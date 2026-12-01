// TimelineService: the Timeline view's feed (GET /api/timeline, views/timeline-view.js): the
// project's commits, releases, reviews and dated work files, newest first.
//
//   { entries: [{ kind, id, title, at, detail }] }
//   commit, release  a git commit (a release: one with a tag). detail: hash, shortHash, author,
//                    parents (short hashes), lane (the branch graph's column), branchTips (the local
//                    branches whose tip it is), tags, releaseStatus ("released": in the latest
//                    release; "reviewed": in the range of a done review, closed or fully
//                    assessed; "in-review": of an open one; "pending": none of these).
//                    The working tree's uncommitted changes are one more commit-like entry
//                    (isUncommitted), at the top, on the current branch's lane.
//   review           a review session (ReviewsService). detail: scope, pageCount, reviewedCount.
//   work             a file under work/ whose name starts with its date (2026-12-01-notes.md).
//                    detail: path.
//
// Commits are those touching the project's folder (it may sit inside a larger repository), the
// latest MAX_COMMITS across every branch. Not a git repository: reviews and work files only.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const TimelineKind = { Commit: "commit", Release: "release", Review: "review", Work: "work" } as const;
export const ReleaseStatus = { Released: "released", Reviewed: "reviewed", InReview: "in-review", Pending: "pending" } as const;

const MAX_COMMITS = 200;
const MAX_WORK_FILES = 200;
const MAX_WORK_DEPTH = 4;
const FIELD = "\x1f";
const DATED = /^(\d{4}-\d{2}-\d{2})/;

export interface TimelineEntry { kind: string; id: string; title: string; at: string; detail: Record<string, unknown>; }

interface Commit {
  hash: string; shortHash: string; parents: string[]; author: string; at: string; subject: string;
  branchTips: string[]; tags: string[]; lane?: number;
}

interface ReviewSummary { id: string; title: string; scope?: string[]; createdAt?: string; pageCount?: number; reviewedCount?: number; baselineCommit?: string | null; targetCommit?: string | null; lifecycleStatus?: string; }

export interface TimelineServiceContext {
  appConfigDir: string;
  /** The project's reviews, newest first (ReviewsService.list()). */
  reviews: () => ReviewSummary[];
}

export class TimelineService {
  private readonly context: TimelineServiceContext;
  constructor(context: TimelineServiceContext) { this.context = context; }

  entries(): { entries: TimelineEntry[] } {
    const commits = this.commits();
    const reviews = this.safeReviews();
    TimelineService.assignLanes(commits);
    const status = this.releaseStatuses(commits, reviews);
    const entries: TimelineEntry[] = [
      ...this.uncommitted(commits),
      ...commits.map((c) => ({
        kind: c.tags.length ? TimelineKind.Release : TimelineKind.Commit,
        id: c.hash,
        title: c.tags.length ? `${c.tags.join(", ")}: ${c.subject}` : c.subject,
        at: c.at,
        detail: {
          hash: c.hash, shortHash: c.shortHash, author: c.author, parents: c.parents, lane: c.lane,
          branchTips: c.branchTips, tags: c.tags, releaseStatus: status.get(c.hash) ?? ReleaseStatus.Pending,
        },
      })),
      ...reviews.filter((r) => r.createdAt).map((r) => ({
        kind: TimelineKind.Review, id: r.id, title: r.title || r.id, at: r.createdAt as string,
        detail: { scope: r.scope || [], pageCount: r.pageCount || 0, reviewedCount: r.reviewedCount || 0 },
      })),
      ...this.workFiles(),
    ];
    // Newest first; the uncommitted entry (now) leads.
    entries.sort((a, b) => TimelineService.time(b.at) - TimelineService.time(a.at));
    return { entries };
  }

  private static time(at: string): number {
    const t = Date.parse(at);
    return Number.isNaN(t) ? 0 : t;
  }

  private git(args: string[]): string | null {
    try {
      return execFileSync("git", args, { cwd: this.context.appConfigDir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15_000, maxBuffer: 16 * 1024 * 1024 });
    } catch { return null; }
  }

  private safeReviews(): ReviewSummary[] {
    try { return this.context.reviews(); } catch { return []; }
  }

  // The latest commits touching the project, on every branch, newest first.
  commits(): Commit[] {
    const format = ["%H", "%h", "%p", "%an", "%aI", "%s", "%D"].join(FIELD);
    const out = this.git(["log", "--all", "--date-order", `-n${MAX_COMMITS}`, `--format=${format}`, "--", "."]);
    if (!out) return [];
    // A remote's branches (origin/main) are not the project's own: local branch names may have a
    // slash too (feature/x), so remotes are told apart by their names.
    const remotes = (this.git(["remote"]) || "").split("\n").map((r) => r.trim()).filter(Boolean);
    const isRemote = (ref: string) => remotes.some((remote) => ref.startsWith(`${remote}/`));
    return out.split("\n").filter(Boolean).map((line) => {
      const [hash, shortHash, parents, author, at, subject, refs] = line.split(FIELD);
      const names = (refs || "").split(",").map((r) => r.trim()).filter(Boolean);
      const tags = names.filter((r) => r.startsWith("tag: ")).map((r) => r.slice(5));
      const branchTips = names
        .filter((r) => !r.startsWith("tag: ") && r !== "HEAD")
        .map((r) => r.replace(/^HEAD -> /, ""))
        .filter((r) => !isRemote(r));
      return { hash, shortHash, parents: (parents || "").split(" ").filter(Boolean), author, at, subject, branchTips, tags };
    });
  }

  /**
   * One commit, for the Timeline's right panel: its message, author and date, and the project's
   * files it changed (against its first parent; the first commit, against nothing), each with
   * its status. "uncommitted": the working tree's changes in the project.
   */
  commit(ref: string): { hash: string; shortHash: string; subject: string; body: string; author: string; at: string; uncommitted: boolean; files: { path: string; status: string; label: string; from?: string }[] } {
    const prefix = this.repoPrefix();
    const project = (p: string) => (prefix && p.startsWith(prefix) ? p.slice(prefix.length) : prefix ? null : p);
    if (ref === "uncommitted") {
      const files = (this.git(["status", "--porcelain=v1", "--", "."]) || "").split("\n").filter((l) => l.length > 3).map((line) => {
        // Porcelain: "XY path" (index X, worktree Y; "??" untracked), "XY from -> to" for a rename.
        const code = line[0] === "?" ? "?" : line[0] !== " " ? line[0] : line[1];
        const [from, to] = line.slice(3).replace(/^"|"$/g, "").split(" -> ");
        return { path: project(to ?? from), status: code === "?" ? "A" : code, label: TimelineService.statusLabel(code), ...(to ? { from: project(from) ?? from } : {}) };
      }).filter((f): f is { path: string; status: string; label: string } => Boolean(f.path));
      return { hash: "uncommitted", shortHash: "", subject: "Uncommitted changes", body: "", author: "", at: new Date().toISOString(), uncommitted: true, files };
    }
    if (!/^[0-9a-f]{4,40}$/i.test(ref)) throw Object.assign(new Error("Not a commit hash."), { status: 400 });
    const meta = this.git(["log", "-1", `--format=%H${FIELD}%h${FIELD}%an${FIELD}%aI${FIELD}%s${FIELD}%b`, ref]);
    if (!meta) throw Object.assign(new Error(`No commit ${ref}.`), { status: 404 });
    const [hash, shortHash, author, at, subject, ...body] = meta.replace(/\s+$/, "").split(FIELD);
    const parent = (this.git(["rev-parse", "--verify", "--quiet", `${hash}^`]) || "").trim();
    const out = parent
      ? this.git(["diff", "--name-status", "-M", parent, hash, "--", "."])
      : this.git(["diff-tree", "--root", "-r", "--no-commit-id", "--name-status", "-M", hash, "--", "."]);
    const files = (out || "").split("\n").filter(Boolean).map((line) => {
      const parts = line.split("\t");
      const code = parts[0][0];
      const renamed = parts.length > 2;
      return { path: project(parts[parts.length - 1]), status: code, label: TimelineService.statusLabel(code), ...(renamed ? { from: project(parts[1]) ?? parts[1] } : {}) };
    }).filter((f): f is { path: string; status: string; label: string } => Boolean(f.path));
    return { hash, shortHash, subject, body: body.join(FIELD).trim(), author, at, uncommitted: false, files };
  }

  private static statusLabel(code: string): string {
    return ({ M: "modified", A: "added", D: "deleted", R: "renamed", C: "copied", T: "type changed", U: "conflicted", "?": "new" } as Record<string, string>)[code] || "changed";
  }

  // The project's folder within the repository ("" at its root): git reports paths from the root.
  private repoPrefix(): string {
    const top = (this.git(["rev-parse", "--show-toplevel"]) || "").trim();
    if (!top) return "";
    const rel = path.relative(path.resolve(top), path.resolve(this.context.appConfigDir)).split(path.sep).join("/");
    return !rel || rel.startsWith("..") ? "" : `${rel}/`;
  }

  // A git-graph layout, newest first: a commit takes the column that was waiting for it (the
  // first, when several were: their branches merge here), or the first free one; its first parent
  // continues in its column, any other parent takes a free one.
  static assignLanes(commits: Commit[]): void {
    const waiting: (string | null)[] = [];
    const free = () => { const i = waiting.indexOf(null); return i < 0 ? waiting.push(null) - 1 : i; };
    for (const c of commits) {
      let lane = waiting.indexOf(c.shortHash);
      if (lane < 0) lane = free();
      for (let i = 0; i < waiting.length; i++) if (i !== lane && waiting[i] === c.shortHash) waiting[i] = null;
      c.lane = lane;
      const [first, ...others] = c.parents;
      waiting[lane] = first ?? null;
      for (const parent of others) if (!waiting.includes(parent)) waiting[free()] = parent;
    }
  }

  // Released: reachable from the latest release (a tagged commit). Reviewed: in the range of a
  // review that is done (closed, or every page assessed). In review: in the range of a review not
  // done yet. Else pending. A review's range is baseline..target; a review of the working tree
  // (no target commit) covers the commits after its baseline made before the review was created,
  // never a later one.
  private releaseStatuses(commits: Commit[], reviews: ReviewSummary[]): Map<string, string> {
    const status = new Map<string, string>();
    const byHash = new Map(commits.map((c) => [c.hash, c]));
    const reachable = (range: string[]) => (this.git(["rev-list", `-n${MAX_COMMITS * 5}`, ...range]) || "").split("\n").filter((h) => byHash.has(h));
    const rank: Record<string, number> = { [ReleaseStatus.InReview]: 1, [ReleaseStatus.Reviewed]: 2 };
    for (const r of reviews) {
      if (!r.baselineCommit || !/^[0-9a-f]{4,40}$/i.test(r.baselineCommit)) continue;
      const toCommit = Boolean(r.targetCommit && /^[0-9a-f]{4,40}$/i.test(r.targetCommit));
      const created = Date.parse(r.createdAt || "");
      if (!toCommit && Number.isNaN(created)) continue;
      const done = r.lifecycleStatus === "closed" || (Boolean(r.pageCount) && r.reviewedCount === r.pageCount);
      const mark = done ? ReleaseStatus.Reviewed : ReleaseStatus.InReview;
      for (const h of reachable([`${r.baselineCommit}..${toCommit ? r.targetCommit : "HEAD"}`])) {
        if (!toCommit && Date.parse(byHash.get(h)!.at) > created) continue;
        if ((rank[status.get(h) ?? ""] ?? 0) < rank[mark]) status.set(h, mark);
      }
    }
    const release = commits.find((c) => c.tags.length);
    if (release) for (const h of reachable([release.hash])) status.set(h, ReleaseStatus.Released);
    return status;
  }

  // The working tree's uncommitted changes in the project, as one entry on the current branch.
  private uncommitted(commits: Commit[]): TimelineEntry[] {
    const out = this.git(["status", "--porcelain=v1", "--", "."]);
    const count = (out || "").split("\n").filter(Boolean).length;
    if (!count) return [];
    const branch = (this.git(["rev-parse", "--abbrev-ref", "HEAD"]) || "").trim();
    const head = (this.git(["rev-parse", "--short", "HEAD"]) || "").trim();
    return [{
      kind: TimelineKind.Commit, id: "uncommitted", title: `Uncommitted changes (${count} file${count === 1 ? "" : "s"})`,
      at: new Date().toISOString(),
      detail: { isUncommitted: true, branchTips: branch && branch !== "HEAD" ? [branch] : [], parents: head && commits.some((c) => c.shortHash === head) ? [head] : [], releaseStatus: ReleaseStatus.Pending },
    }];
  }

  // Files under work/ named by their date, newest first.
  private workFiles(): TimelineEntry[] {
    const root = path.join(this.context.appConfigDir, "work");
    const found: TimelineEntry[] = [];
    const walk = (dir: string, depth: number) => {
      if (depth > MAX_WORK_DEPTH || found.length >= MAX_WORK_FILES) return;
      let entries: fs.Dirent[];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        if (entry.name.startsWith(".")) continue;
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(abs, depth + 1); continue; }
        const date = entry.name.match(DATED)?.[1];
        if (!date || !/\.(md|json)$/i.test(entry.name)) continue;
        const rel = path.relative(this.context.appConfigDir, abs).split(path.sep).join("/");
        found.push({ kind: TimelineKind.Work, id: rel, title: TimelineService.titleOf(abs, entry.name), at: date, detail: { path: rel } });
      }
    };
    walk(root, 0);
    return found;
  }

  // A Markdown file's first heading, else its name without the date and extension.
  private static titleOf(abs: string, name: string): string {
    if (/\.md$/i.test(name)) {
      try {
        const heading = fs.readFileSync(abs, "utf8").match(/^#\s+(.+)$/m)?.[1]?.trim();
        if (heading) return heading;
      } catch { /* the name, below */ }
    }
    return name.replace(DATED, "").replace(/\.(md|json)$/i, "").replace(/^[-_\s]+/, "") || name;
  }
}
