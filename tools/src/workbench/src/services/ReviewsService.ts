// ReviewsService: named review sessions (/api/reviews*) — a scoped, named review of what
// changed between two commits, saved under work/reviews/<id>.json, with a per-page status +
// note recorded as the reviewer works through the affected files. The target may be the working
// tree (WORKTREE), so work in progress is reviewed before it is committed.
//
// Distinct from PageAnnotationsService's element-anchored reviewer notes: a review session is a
// whole-page assessment (status + note, no DOM target), grouped under one named, listable review
// rather than living loose in a single project-wide annotations store.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { gitIgnoredFolders } from "./NavigationService.ts";

export interface ReviewsServiceContext {
  root: string;        // the git repository root — used as the cwd for every git invocation
  appConfigDir: string; // the application's own directory — used for path-relative operations
                        // (scope-file listing, work/reviews/ storage). May be root itself, or a
                        // subfolder of it when the app lives nested inside a larger repo.
  exclude?: string[];   // folder names the tree never shows (workbench.json "exclude"); pages skip them too
}

// Scope values map to a root folder (or folders) under the project the review is limited to.
// "app" covers implementation; the specs scopes match folder-catalog.json's canonical layout.
const SCOPE_ROOTS: Record<string, string[]> = {
  requirements: ["specs/requirements"],
  architecture: ["specs/architecture"],
  design: ["specs/design"],
  app: ["app"],
};

export const REVIEW_STATUSES = ["Not reviewed", "Looks correct", "Needs change", "Needs clarification", "Not applicable"];

interface ReviewPage { status: string; note: string; changed?: boolean; updatedAt?: string; }
// How a review opens (the review's profile): the tree limited to its pages or to modified ones,
// and the theme it is read in. A link to the review (?review=<id>) applies them.
interface ReviewOptions { scopeOnly?: boolean; modifiedOnly?: boolean; theme?: string }
interface ReviewDoc {
  id: string; title: string; purpose?: string; scope: string[]; options?: ReviewOptions;
  baselineCommit: string; targetCommit: string;
  createdAt: string; lifecycleStatus: "active" | "closed"; closedAt: string | null;
  pages: Record<string, ReviewPage>; changedFiles: string[];
}
interface SectionSplit { heading: string | null; level: number; body: string[]; }
interface DiffPart { type: "equal" | "del" | "ins"; text: string; }
interface SectionDiff { heading: string | null; level: number; status: "changed" | "added" | "removed"; diff: DiffPart[] | null; }

function cleanOptions(value: unknown): ReviewOptions {
  const v = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const out: ReviewOptions = {};
  if (v.scopeOnly === true) out.scopeOnly = true;
  if (v.modifiedOnly === true) out.modifiedOnly = true;
  if (typeof v.theme === "string" && /^[a-z-]{1,20}$/.test(v.theme)) out.theme = v.theme;
  return out;
}

// The order a reviewer reads the pages in: top down, the way the business is explained. In the
// requirements: the domain, the roles, then each capability (its overview, workflows, use cases,
// then its entities, each main entity before its parts, then its rules and events), then the diagrams; then the
// architecture, the design, and the app. Alphabetical within each.
const AREAS = ["specs/requirements/", "specs/architecture/", "specs/design/", "app/"];
const CAPABILITY_PARTS: Record<string, number> = { "overview.md": 0, workflows: 1, "use-cases": 2, "business-rules": 4, events: 5 };
function readingKey(p: string): (string | number)[] {
  const area = AREAS.findIndex((a) => p.startsWith(a));
  if (area !== 0) return [area < 0 ? AREAS.length : area, p];
  const rest = p.slice(AREAS[0].length);
  if (rest === "domain.md") return [0, 0];
  if (rest.startsWith("roles/")) return [0, 1, rest];
  if (rest.startsWith("capabilities/")) {
    const [, cap = "", part = "", ...more] = rest.split("/");
    const kind = CAPABILITY_PARTS[part] ?? 3;
    const file = more.join("/");
    return [0, 2, cap, kind, part, kind === 3 && file === `${part}.md` ? 0 : 1, file];
  }
  return [0, rest.startsWith("diagrams/") ? 3 : 4, rest];
}
export function readingOrder(paths: string[]): string[] {
  const keyed = paths.map((p) => ({ p, k: readingKey(p) }));
  keyed.sort((a, b) => {
    for (let i = 0; i < Math.max(a.k.length, b.k.length); i++) {
      const x = a.k[i] ?? "", y = b.k[i] ?? "";
      if (x === y) continue;
      return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    }
    return 0;
  });
  return keyed.map((e) => e.p);
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }
function notFound(message: string) { return Object.assign(new Error(message), { status: 404 }); }

const ID_UNSAFE_RE = /[^a-z0-9-]+/g;
function slugify(text: string): string {
  const slug = String(text || "").trim().toLowerCase().replace(ID_UNSAFE_RE, "-").replace(/^-+|-+$/g, "");
  return slug || "review";
}

const HEADING_RE = /^(#{1,6})\s+(.+)$/;

function splitSections(text: string): SectionSplit[] {
  const sections: SectionSplit[] = [];
  let heading: string | null = null, level = 0, bodyLines: string[] = [];
  for (const line of text.split("\n")) {
    const match = line.match(HEADING_RE);
    if (match) {
      sections.push({ heading, level, body: bodyLines });
      level = match[1].length;
      heading = match[2].trim();
      bodyLines = [line];
    } else {
      bodyLines.push(line);
    }
  }
  sections.push({ heading, level, body: bodyLines });
  return sections;
}

// The most cells the word diff's table may have (about 32 MB of numbers). A section bigger than
// that, after its unchanged start and end are set aside, is shown as its old middle removed and its
// new middle added, rather than running the server out of memory (a long changelog with no
// headings is one section of tens of thousands of words).
const MAX_DIFF_CELLS = 4_000_000;

// Longest-common-subsequence word diff via classic O(n*m) DP, over what lies between the two
// texts' common start and common end: an edit is usually local, so that is small even in a long
// section.
function wordDiff(oldText: string, newText: string): DiffPart[] | null {
  const oldNorm = oldText.replace(/\s+/g, " ").trim();
  const newNorm = newText.replace(/\s+/g, " ").trim();
  if (oldNorm === newNorm) return null;
  const allOld = oldNorm.match(/\S+|\s+/g) || [];
  const allNew = newNorm.match(/\S+|\s+/g) || [];
  let start = 0;
  while (start < allOld.length && start < allNew.length && allOld[start] === allNew[start]) start++;
  let end = 0;
  while (end < allOld.length - start && end < allNew.length - start && allOld[allOld.length - 1 - end] === allNew[allNew.length - 1 - end]) end++;
  const oldWords = allOld.slice(start, allOld.length - end);
  const newWords = allNew.slice(start, allNew.length - end);
  const head = allOld.slice(0, start).join("");
  const tail = allOld.slice(allOld.length - end).join("");
  const framed = (middle: DiffPart[]): DiffPart[] => [
    ...(head ? [{ type: "equal" as const, text: head }] : []), ...middle, ...(tail ? [{ type: "equal" as const, text: tail }] : []),
  ];
  if ((oldWords.length + 1) * (newWords.length + 1) > MAX_DIFF_CELLS) {
    return framed([
      ...(oldWords.length ? [{ type: "del" as const, text: oldWords.join("") }] : []),
      ...(newWords.length ? [{ type: "ins" as const, text: newWords.join("") }] : []),
    ]);
  }

  const n = oldWords.length, m = newWords.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = oldWords[i] === newWords[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const out: DiffPart[] = [];
  const push = (type: DiffPart["type"], text: string) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (oldWords[i] === newWords[j]) { push("equal", oldWords[i]); i++; j++; }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) { push("del", oldWords[i]); i++; }
    else { push("ins", newWords[j]); j++; }
  }
  while (i < n) { push("del", oldWords[i]); i++; }
  while (j < m) { push("ins", newWords[j]); j++; }
  return framed(out);
}

// Diff baseline_text against target_text section-by-section, where sections are defined by the
// BASELINE's own headings — matched into the target by heading text. A section present in target
// but not baseline is reported as "added"; one present in baseline but not target as "removed".
// Returns entries in baseline document order, with added-only target sections appended at the
// end in target document order.
function sectionDiffs(baselineText: string, targetText: string): SectionDiff[] {
  const baselineSections = splitSections(baselineText);
  const targetSections = splitSections(targetText);
  const targetByHeading = new Map(targetSections.map((s) => [s.heading, s]));
  const baselineHeadings = new Set(baselineSections.map((s) => s.heading));

  const results: SectionDiff[] = [];
  for (const section of baselineSections) {
    const oldBody = section.body.join("\n");
    const targetSection = targetByHeading.get(section.heading);
    if (!targetSection) {
      if (oldBody.trim()) results.push({ heading: section.heading, level: section.level, status: "removed", diff: null });
      continue;
    }
    const newBody = targetSection.body.join("\n");
    const diff = wordDiff(oldBody, newBody);
    if (diff !== null) results.push({ heading: section.heading, level: targetSection.level, status: "changed", diff });
  }
  for (const section of targetSections) {
    if (!baselineHeadings.has(section.heading) && section.heading !== null) {
      results.push({ heading: section.heading, level: section.level, status: "added", diff: null });
    }
  }
  return results;
}

const WORKTREE = "WORKTREE";

export class ReviewsService {
  private readonly context: ReviewsServiceContext;
  constructor(context: ReviewsServiceContext) { this.context = context; }
  /** The application's folder: what a request from outside the browser names as its project (?folder=). */
  get projectDir(): string { return this.context.appConfigDir; }

  // timeout is required: execFileSync blocks Node's entire single-threaded event loop until the
  // child exits, so a git call that hangs for any reason (a stale index.lock, a credential
  // helper prompting for input that never arrives, a stalled network filesystem) would freeze
  // every request for every open tab, indefinitely, with no way to recover short of killing the
  // process. A timeout turns that into an ordinary failed call — every caller already handles
  // runGit() returning null.
  private runGit(args: string[]): string | null {
    try {
      return execFileSync("git", args, { cwd: this.context.appConfigDir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000 }).trim();
    } catch { return null; }
  }

  // WORKTREE as a target is the working tree as it is now, uncommitted changes and new files
  // included: work in progress is reviewed before (or without) a commit.
  private resolveCommit(ref: string): string | null { return ref === WORKTREE ? WORKTREE : this.runGit(["rev-parse", ref]); }

  private commitTimestamp(ref: string): number | null {
    const out = this.runGit(["log", "-1", "--format=%ct", ref]);
    if (out === null || !out.trim()) return null;
    const n = Number.parseInt(out.trim(), 10);
    return Number.isNaN(n) ? null : n;
  }

  // True only when both timestamps resolve and target is strictly earlier than baseline.
  // Unresolvable refs are left for git to complain about elsewhere, not treated as an ordering
  // error here.
  private targetBeforeBaseline(baseline: string, target: string): boolean {
    if (target === WORKTREE) return false;
    const baselineTs = this.commitTimestamp(baseline);
    const targetTs = this.commitTimestamp(target);
    if (baselineTs === null || targetTs === null) return false;
    return targetTs < baselineTs;
  }

  private gitRepoRoot(): string | null {
    const out = this.runGit(["rev-parse", "--show-toplevel"]);
    return out ? path.resolve(out) : null;
  }

  private repoRootPrefix(): string {
    const repoRoot = this.gitRepoRoot();
    if (!repoRoot) return "";
    const rel = path.relative(repoRoot, path.resolve(this.context.appConfigDir)).split(path.sep).join("/");
    if (!rel || rel === "." || rel.startsWith("..")) return "";
    return rel.replace(/\/$/, "") + "/";
  }

  // Content of pagePath as it existed at commit, or null if the file didn't exist there (a
  // new/deleted file) or git failed. `git show` resolves <commit>:<path> relative to the repo
  // root, not cwd, so reproject pagePath onto the repo root first.
  private showFileAtCommit(commit: string, pagePath: string): string | null {
    if (commit === WORKTREE) {
      try { return fs.readFileSync(path.join(this.context.appConfigDir, pagePath), "utf8").replace(/\r\n/g, "\n").trimEnd(); } catch { return null; }
    }
    const prefix = this.repoRootPrefix();
    const repoRelPath = prefix ? `${prefix}${pagePath}` : pagePath;
    return this.runGit(["show", `${commit}:${repoRelPath}`]);
  }

  // Files that differ between baseline and target, as root-relative posix paths. Empty list
  // (not an error) when git is unavailable or the diff itself fails — callers fall back to
  // scanning the scope root fresh.
  private changedFiles(baseline: string, target: string): string[] {
    // Against the working tree: tracked files that differ from the baseline (staged or not), and
    // new files git does not ignore; both as repo-root paths, like a diff between two commits.
    const out = target === WORKTREE
      ? [this.runGit(["diff", "--name-only", baseline]), this.runGit(["ls-files", "--others", "--exclude-standard", "--full-name"])].filter((x) => x !== null).join("\n")
      : this.runGit(["diff", "--name-only", `${baseline}..${target}`]);
    if (out === null) return [];
    const prefix = this.repoRootPrefix();
    const result: string[] = [];
    for (const line of out.split("\n")) {
      let rel = line.trim().replace(/\\/g, "/");
      if (!rel) continue;
      if (prefix) {
        if (!rel.startsWith(prefix)) continue;
        rel = rel.slice(prefix.length);
      }
      result.push(rel);
    }
    return result;
  }

  private scopePaths(scope: string[]): string[] {
    return scope.flatMap((s) => SCOPE_ROOTS[s] || []);
  }

  private inScope(relPath: string, scopePaths: string[]): boolean {
    const relNorm = relPath.replace(/\\/g, "/");
    return scopePaths.some((root) => relNorm === root || relNorm.startsWith(root + "/"));
  }

  // The tree's rule for a folder it does not show (NavigationService.skipsFolder): dot folders, the
  // configured "exclude" names (node_modules), and folders git ignores. A review's pages are the
  // pages the tree shows: a package's README in node_modules is not one.
  private ignoredFolders?: Set<string>;
  private skipsFolder(name: string, absPath: string): boolean {
    if (name.startsWith(".") || name === "node_modules" || (this.context.exclude || []).includes(name)) return true;
    this.ignoredFolders ??= gitIgnoredFolders(this.context.appConfigDir);
    return this.ignoredFolders.has(path.resolve(absPath));
  }

  // Whether a project-relative file lies in a folder the tree skips.
  private inSkippedFolder(relPath: string): boolean {
    const parts = relPath.replace(/\\/g, "/").split("/").slice(0, -1);
    let abs = this.context.appConfigDir;
    for (const part of parts) {
      abs = path.join(abs, part);
      if (this.skipsFolder(part, abs)) return true;
    }
    return false;
  }

  // Every markdown file under the scope roots that the tree shows, root-relative posix paths.
  private listScopeFiles(scopePaths: string[]): string[] {
    const found: string[] = [];
    const walk = (dir: string) => {
      let entries: fs.Dirent[];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { if (!this.skipsFolder(entry.name, full)) walk(full); continue; }
        if (/\.(md|markdown)$/i.test(entry.name)) found.push(path.relative(this.context.appConfigDir, full).split(path.sep).join("/"));
      }
    };
    for (const rootRel of scopePaths) {
      const root = path.join(this.context.appConfigDir, rootRel);
      if (fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) walk(root);
    }
    return found;
  }

  private reviewsRoot(): string { return path.join(this.context.appConfigDir, "work", "reviews"); }
  private reviewPath(reviewId: string): string {
    const safeId = String(reviewId || "").trim().toLowerCase().replace(ID_UNSAFE_RE, "-").replace(/^-+|-+$/g, "");
    return path.join(this.reviewsRoot(), `${safeId}.json`);
  }

  private loadReview(filePath: string): ReviewDoc | null {
    try { return JSON.parse(fs.readFileSync(filePath, "utf8")); } catch { return null; }
  }

  private saveReview(filePath: string, doc: ReviewDoc): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = filePath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(doc, null, 2) + "\n");
    fs.renameSync(tmp, filePath);
  }

  // A review against the working tree: which files differ is recomputed from the working tree as
  // it is now, in memory only (saving would rewrite the review on every read).
  private withCurrentChanges(doc: ReviewDoc): ReviewDoc & { order: string[] } {
    const current = this.currentPages(doc);
    // A page whose file is gone (renamed or removed since the review began) and that holds no
    // finding is no longer part of the review; one with a finding stays, so the finding is not
    // lost, but is not read.
    // So is a page in a folder the tree skips (node_modules, a git-ignored build): reviews made
    // before those were skipped listed every README in node_modules as a page.
    const exists = (p: string) => fs.existsSync(path.join(this.context.appConfigDir, p)) && !this.inSkippedFolder(p);
    const pages = Object.fromEntries(Object.entries(current.pages || {}).filter(([p, e]) => exists(p) || (e?.status && e.status !== "Not reviewed") || e?.note));
    return { ...current, pages, order: readingOrder(Object.keys(pages).filter(exists)) };
  }

  private currentPages(doc: ReviewDoc): ReviewDoc {
    if (doc.targetCommit !== WORKTREE || !doc.baselineCommit) return doc;
    const allChanged = this.changedFiles(doc.baselineCommit, WORKTREE).sort();
    const changedSet = new Set(allChanged);
    const pages = doc.pages && typeof doc.pages === "object" ? doc.pages : {};
    const scopePaths = this.scopePaths(doc.scope || []);
    const current: Record<string, ReviewPage> = {};
    for (const p of new Set([...Object.keys(pages), ...this.listScopeFiles(scopePaths)])) current[p] = { ...(pages[p] || { status: "Not reviewed", note: "" }), changed: changedSet.has(p) };
    return { ...doc, pages: current, changedFiles: allChanged };
  }

  private reviewSummary(doc: ReviewDoc) {
    doc = this.withCurrentChanges(doc);
    const pages = doc.pages && typeof doc.pages === "object" ? doc.pages : {};
    const values = Object.values(pages);
    const reviewed = values.filter((p) => p?.status && p.status !== "Not reviewed").length;
    const changed = values.filter((p) => p?.changed).length;
    return {
      id: doc.id, title: doc.title, purpose: doc.purpose || "", scope: doc.scope, options: doc.options || {},
      baselineCommit: doc.baselineCommit, targetCommit: doc.targetCommit, createdAt: doc.createdAt,
      // Reviews saved before this field existed have no "lifecycleStatus" key at all — default
      // them to "active" rather than treating a missing key as "closed".
      lifecycleStatus: doc.lifecycleStatus || "active", closedAt: doc.closedAt ?? null,
      pageCount: Object.keys(pages).length, reviewedCount: reviewed, changedCount: changed,
    };
  }

  private listCommits(limit = 50) {
    const out = this.runGit(["log", `--max-count=${limit}`, "--format=%H|%h|%ad|%s", "--date=short"]);
    if (out === null) return [];
    const commits: { hash: string; shortHash: string; date: string; label: string }[] = [];
    for (const line of out.split("\n")) {
      const parts = line.split("|");
      if (parts.length < 4) continue;
      const [full, short, date, ...rest] = parts;
      commits.push({ hash: full, shortHash: short, date, label: rest.join("|") });
    }
    return commits;
  }

  commits() {
    return { commits: this.listCommits() };
  }

  // What a review would cover, before it is created: how many files differ between baseline and
  // target, and how many of those (and how many pages in all) fall in the chosen scope.
  preview(query: { baselineCommit?: string | null; targetCommit?: string | null; scope?: string | null }) {
    const baseline = (query.baselineCommit || "").trim() || "HEAD";
    const target = (query.targetCommit || "").trim() || WORKTREE;
    const scope = String(query.scope || "").split(",").map((s) => s.trim()).filter((s) => s in SCOPE_ROOTS);
    const scopePaths = this.scopePaths(scope);
    const changed = this.changedFiles(baseline, target);
    const changedInScope = changed.filter((p) => this.inScope(p, scopePaths));
    return {
      baselineCommit: baseline, targetCommit: target, scope,
      changedCount: changed.length, changedInScopeCount: changedInScope.length,
      pageCount: scope.length ? this.listScopeFiles(scopePaths).length : 0,
      changedInScope: changedInScope.slice(0, 50),
    };
  }

  list() {
    const root = this.reviewsRoot();
    const summaries: ReturnType<ReviewsService["reviewSummary"]>[] = [];
    if (fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) {
      for (const name of fs.readdirSync(root).filter((f) => f.endsWith(".json")).sort()) {
        const doc = this.loadReview(path.join(root, name));
        if (doc) summaries.push(this.reviewSummary(doc));
      }
    }
    summaries.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return { reviews: summaries, statuses: REVIEW_STATUSES, scopes: Object.keys(SCOPE_ROOTS) };
  }

  create(body: { title?: unknown; purpose?: unknown; scope?: unknown; baselineCommit?: unknown; targetCommit?: unknown; options?: unknown }): ReviewDoc {
    const title = (typeof body.title === "string" ? body.title.trim() : "") || "Untitled review";
    const scope = Array.isArray(body.scope) ? body.scope.filter((s): s is string => typeof s === "string" && s in SCOPE_ROOTS) : [];
    if (!scope.length) throw badRequest("scope is required (requirements, architecture, design, app)");

    const baselineRef = (typeof body.baselineCommit === "string" ? body.baselineCommit.trim() : "") || "HEAD";
    const targetRef = (typeof body.targetCommit === "string" ? body.targetCommit.trim() : "") || WORKTREE;
    const baselineCommit = this.resolveCommit(baselineRef) || baselineRef;
    const targetCommit = this.resolveCommit(targetRef) || targetRef;
    if (this.targetBeforeBaseline(baselineCommit, targetCommit)) throw badRequest("Target commit must be the same as or after the baseline commit");

    const scopePaths = this.scopePaths(scope);
    // Every file in scope is always a review page, regardless of whether anything changed
    // between baseline and target — "changed" is a signal on top of the full page set, not a
    // filter on it.
    const pagePaths = this.listScopeFiles(scopePaths);
    const allChanged = this.changedFiles(baselineRef, targetRef);
    const changedSet = new Set(allChanged.filter((p) => this.inScope(p, scopePaths)));

    let reviewId = `${new Date().toISOString().slice(0, 10)}-${slugify(title)}`;
    let filePath = this.reviewPath(reviewId);
    if (fs.statSync(filePath, { throwIfNoEntry: false })) {
      reviewId = `${reviewId}-${Date.now()}`;
      filePath = this.reviewPath(reviewId);
    }

    const doc: ReviewDoc = {
      id: reviewId, title, purpose: typeof body.purpose === "string" ? body.purpose.trim() : "", scope, options: cleanOptions(body.options), baselineCommit, targetCommit,
      createdAt: new Date().toISOString(), lifecycleStatus: "active", closedAt: null,
      pages: Object.fromEntries(pagePaths.map((p) => [p, { status: "Not reviewed", note: "", changed: changedSet.has(p) }])),
      // Every file changed between baseline/target, regardless of the review's scope — separate
      // from "pages" (intentionally scope-limited) so the tree's changed-dot badge can reflect a
      // real change on a file the reviewer navigates to outside the review's declared scope.
      changedFiles: [...allChanged].sort(),
    };
    this.saveReview(filePath, doc);
    return this.withCurrentChanges(doc);
  }

  get(reviewId: string): ReviewDoc {
    const filePath = this.reviewPath(reviewId);
    const doc = this.loadReview(filePath);
    if (!doc) throw notFound("Review not found");
    // Backfill changedFiles for a review saved before this field existed, so the tree's
    // changed-dot badge works for old reviews too, the first time they're loaded.
    if (!Array.isArray(doc.changedFiles)) {
      doc.changedFiles = doc.baselineCommit && doc.targetCommit ? this.changedFiles(doc.baselineCommit, doc.targetCommit).sort() : [];
      this.saveReview(filePath, doc);
    }
    return this.withCurrentChanges(doc);
  }

  // Edit a review's title/scope/baseline/target. Changing scope or either commit recomputes the
  // page set, but preserves the status/note already recorded for any page that remains in scope.
  update(reviewId: string, body: { title?: unknown; purpose?: unknown; scope?: unknown; baselineCommit?: unknown; targetCommit?: unknown; options?: unknown }): ReviewDoc {
    const filePath = this.reviewPath(reviewId);
    const doc = this.loadReview(filePath);
    if (!doc) throw notFound("Review not found");

    if ("title" in body) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      doc.title = title || doc.title || "Untitled review";
    }
    // What the review is for, in a sentence ("Does the model match how we take and fulfil orders?").
    if ("purpose" in body) doc.purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";

    if ("options" in body) doc.options = cleanOptions(body.options);
    const scopeChanged = "scope" in body;
    const commitsChanged = "baselineCommit" in body || "targetCommit" in body;

    if (scopeChanged) {
      const scope = Array.isArray(body.scope) ? body.scope.filter((s): s is string => typeof s === "string" && s in SCOPE_ROOTS) : [];
      if (!scope.length) throw badRequest("scope is required (requirements, architecture, design, app)");
      doc.scope = scope;
    }

    if (commitsChanged) {
      const baselineRef = (typeof body.baselineCommit === "string" ? body.baselineCommit : "") || doc.baselineCommit || "HEAD";
      const targetRef = (typeof body.targetCommit === "string" ? body.targetCommit : "") || doc.targetCommit || "HEAD";
      const resolvedBaseline = this.resolveCommit(baselineRef) || baselineRef;
      const resolvedTarget = this.resolveCommit(targetRef) || targetRef;
      if (this.targetBeforeBaseline(resolvedBaseline, resolvedTarget)) throw badRequest("Target commit must be the same as or after the baseline commit");
      doc.baselineCommit = resolvedBaseline;
      doc.targetCommit = resolvedTarget;
    }

    // Reviews saved before changedFiles existed have no such key — backfill it on any edit
    // touching this review.
    const needsChangedFilesBackfill = !("changedFiles" in doc);

    if (scopeChanged || commitsChanged || needsChangedFilesBackfill) {
      const scopePaths = this.scopePaths(doc.scope || []);
      const pagePaths = this.listScopeFiles(scopePaths);
      const allChanged = this.changedFiles(doc.baselineCommit, doc.targetCommit);
      const changedSet = new Set(allChanged.filter((p) => this.inScope(p, scopePaths)));
      const existingPages = doc.pages && typeof doc.pages === "object" ? doc.pages : {};
      const newPages: Record<string, ReviewPage> = {};
      for (const p of pagePaths) {
        const existing = existingPages[p] || { status: "Not reviewed", note: "" };
        newPages[p] = { ...existing, changed: changedSet.has(p) };
      }
      doc.pages = newPages;
      doc.changedFiles = allChanged.sort();
    }

    this.saveReview(filePath, doc);
    return this.withCurrentChanges(doc);
  }

  remove(reviewId: string): void {
    const filePath = this.reviewPath(reviewId);
    if (!fs.statSync(filePath, { throwIfNoEntry: false })) throw notFound("Review not found");
    fs.unlinkSync(filePath);
  }

  close(reviewId: string): ReviewDoc {
    const filePath = this.reviewPath(reviewId);
    const doc = this.loadReview(filePath);
    if (!doc) throw notFound("Review not found");
    doc.lifecycleStatus = "closed";
    doc.closedAt = new Date().toISOString();
    this.saveReview(filePath, doc);
    return doc;
  }

  // Reopening is a label/filter change only — deliberately does NOT touch per-page status/note
  // data, which stays exactly as it was while the review was closed.
  reopen(reviewId: string): ReviewDoc {
    const filePath = this.reviewPath(reviewId);
    const doc = this.loadReview(filePath);
    if (!doc) throw notFound("Review not found");
    doc.lifecycleStatus = "active";
    doc.closedAt = null;
    this.saveReview(filePath, doc);
    return doc;
  }

  updatePage(reviewId: string, pagePath: string, body: { status?: unknown; note?: unknown }): ReviewDoc {
    const filePath = this.reviewPath(reviewId);
    const doc = this.loadReview(filePath);
    if (!doc) throw notFound("Review not found");
    const status = typeof body.status === "string" && REVIEW_STATUSES.includes(body.status) ? body.status : "Not reviewed";
    const note = typeof body.note === "string" ? body.note : "";
    const pages = doc.pages && typeof doc.pages === "object" ? doc.pages : {};
    pagePath = pagePath.replace(/\\/g, "/").replace(/^\.\//, "");
    pages[pagePath] = { ...pages[pagePath], status, note, updatedAt: new Date().toISOString() };
    doc.pages = pages;
    this.saveReview(filePath, doc);
    return this.withCurrentChanges(doc);
  }

  // The review's findings as Markdown (Export findings): what was reviewed, the answers counted,
  // then every page that needs change or clarification with its note, then the rest, in reading
  // order. A page whose file is gone but holds a finding is listed, marked as removed.
  exportFindings(reviewId: string): string {
    const raw = this.loadReview(this.reviewPath(reviewId));
    if (!raw) throw notFound("Review not found");
    const doc = this.withCurrentChanges(raw);
    const pages = doc.pages || {};
    const readable = new Set(doc.order);
    const order = [...doc.order, ...Object.keys(pages).filter((p) => !readable.has(p)).sort()];
    const statusOf = (p: string) => pages[p]?.status || "Not reviewed";
    const count = (status: string) => order.filter((p) => statusOf(p) === status).length;
    const short = (commit: string) => (commit === WORKTREE ? "the working tree" : `\`${commit.slice(0, 7)}\``);
    const entry = (p: string) => {
      const note = (pages[p]?.note || "").trim();
      return [`- **${p}**${readable.has(p) ? "" : " (removed since the review began)"}${note ? "" : " — no note"}`, ...(note ? note.split("\n").map((l) => `  ${l}`) : [])];
    };
    const group = (status: string, title: string) => {
      const list = order.filter((p) => statusOf(p) === status);
      return list.length ? [`## ${title} (${list.length})`, "", ...list.flatMap(entry), ""] : [];
    };
    return [
      `# ${doc.title || doc.id} — findings`, "",
      `Review \`${doc.id}\` of ${(doc.scope || []).join(", ") || "no scope"}, from ${short(doc.baselineCommit)} to ${short(doc.targetCommit)}. Exported ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC.`, "",
      "| Answer | Pages |", "|---|---|",
      ...REVIEW_STATUSES.map((s) => `| ${s} | ${count(s)} |`), "",
      ...group("Needs change", "Needs change"),
      ...group("Needs clarification", "Needs clarification"),
      ...group("Looks correct", "Looks correct"),
      ...group("Not applicable", "Not applicable"),
      ...(count("Not reviewed") ? [`## Not reviewed (${count("Not reviewed")})`, "", ...order.filter((p) => statusOf(p) === "Not reviewed" && readable.has(p)).map((p) => `- ${p}`), ""] : []),
    ].join("\n");
  }

  // What one commit changed in one page: its parent's version against its own, section by
  // section, as pageDiff draws a review's. The file history's rows show it (the Details tab's Git history, through
  // this family's showCommitDiff). A file the commit added or removed says so, with no sections.
  commitDiff(pagePath: string, commit: string) {
    const page = String(pagePath || "").replace(/\\/g, "/").replace(/^\.\//, "");
    if (!page || path.isAbsolute(page) || page.split("/").includes("..")) throw badRequest("path must be a file inside the project.");
    if (!/^[0-9a-f]{4,40}$/i.test(String(commit || ""))) throw badRequest("commit must be a commit hash.");
    const resolved = this.runGit(["rev-parse", "--verify", "--quiet", `${commit}^{commit}`]);
    if (!resolved) throw notFound(`No commit ${commit}.`);
    const parent = this.runGit(["rev-parse", "--verify", "--quiet", `${resolved}^`]);
    const base = { available: true, commit: resolved.slice(0, 7), parent: parent ? parent.slice(0, 7) : null, subject: this.runGit(["log", "-1", "--format=%s", resolved]) || "" };
    const before = parent ? this.showFileAtCommit(parent, page) : null;
    const after = this.showFileAtCommit(resolved, page);
    if (before === null && after === null) return { ...base, available: false, reason: "The file is not in this commit." };
    if (before === null) return { ...base, added: true, sections: [] };
    if (after === null) return { ...base, removed: true, sections: [] };
    if (before === after) return { ...base, unchanged: true, sections: [] };
    const sections = sectionDiffs(before, after);
    return { ...base, unchanged: sections.length === 0, sections };
  }

  // Section-by-section diff of one page between the review's baseline and target commits —
  // "what changed in this concept, by section," shown alongside the status/note widget. Sections
  // are defined by the BASELINE version's own headings; each section's body is diffed word-level
  // so the frontend can render <del>/<ins> spans directly under that section's heading, rather
  // than one undifferentiated unified diff at the top of the page.
  pageDiff(reviewId: string, pagePath: string) {
    const doc = this.loadReview(this.reviewPath(reviewId));
    if (!doc) throw notFound("Review not found");
    const { baselineCommit: baseline, targetCommit: target } = doc;
    if (!baseline || !target) return { available: false, reason: "Review has no baseline/target commit." };

    const baselineText = this.showFileAtCommit(baseline, pagePath);
    const targetText = this.showFileAtCommit(target, pagePath);
    if (baselineText === null || targetText === null) {
      return { available: false, reason: "File does not exist at baseline or target (added/removed file)." };
    }
    if (baselineText === targetText) return { available: true, unchanged: true, sections: [] };

    const sections = sectionDiffs(baselineText, targetText);
    return { available: true, unchanged: sections.length === 0, sections };
  }
}
