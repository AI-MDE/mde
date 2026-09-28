// VcsService: git status and "Create Pull Request Package" (/api/vcs/*) — bundles everything
// since the LAST package — any commits made manually in between, plus whatever is still
// uncommitted — into one reviewable unit. Ported
// from the retired Python Workbench's routes/vcs.py (see framework/workbench.old/src/workbench/
// routes/vcs.py for the original), never previously carried over to this Workbench, which left
// GET /api/vcs/status and POST /api/vcs/commit 404ing for every app despite app.js's PR-package
// UI (and prPackageState) calling them since app.js was written.
//
// No branch creation, no push, no GitHub API calls: packaging never leaves the current branch
// and never touches the remote, so it is safe to use offline and never surprises the user with
// something visible outside their own machine. Packages chain with no gaps: each one's range
// starts exactly where the previous package's ended (or repo root if there is no previous
// package), so "what's in this package" always answers "everything since last time," not an
// arbitrary hand-picked range.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export interface VcsServiceContext {
  root: string;        // the git repository root — used as the cwd for every git invocation
  appConfigDir: string; // the application's own directory — used for path-relative operations
                        // (marker file location, path-safety checks). May be root itself, or a
                        // subfolder of it when the app lives nested inside a larger repo.
}

interface StatusEntry { path: string; status: string; label: string; alreadyCommitted?: boolean; }
interface LastPackage { commitHash: string; message: string; packagedAt: string; }

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

const MARKER_REL_PATH = "work/.pr-package-state.json";

const STATUS_LABELS: Record<string, string> = { M: "modified", A: "added", D: "deleted", R: "renamed", C: "copied", U: "conflicted", "?": "untracked" };
function statusLabel(code: string) { return STATUS_LABELS[code.trim() || "?"] || "changed"; }

// Porcelain v1 lines: "XY path" or "XY old -> new" for renames — keep the new path, and treat
// the index status column as authoritative unless it's blank (pure worktree-only change).
function parsePorcelain(output: string): { path: string; status: string; label: string }[] {
  const entries: { path: string; status: string; label: string }[] = [];
  for (const line of output.split("\n")) {
    if (!line || line.length < 4) continue;
    const indexCode = line[0], worktreeCode = line[1];
    let rest = line.slice(3);
    if (rest.includes(" -> ")) rest = rest.split(" -> ")[1];
    const filePath = rest.trim().replace(/^"|"$/g, "");
    const code = indexCode !== " " ? indexCode : worktreeCode;
    entries.push({ path: filePath, status: code, label: statusLabel(code) });
  }
  return entries;
}

export class VcsService {
  private readonly context: VcsServiceContext;
  constructor(context: VcsServiceContext) { this.context = context; }

  // timeout is required: execFileSync blocks Node's entire single-threaded event loop until the
  // child exits, so a git call that hangs for any reason (a stale index.lock, a credential
  // helper prompting for input that never arrives, a stalled network filesystem) freezes every
  // request for every open tab, indefinitely, with no way to recover short of killing the
  // process. A timeout turns that into an ordinary failed call — every caller already handles
  // { ok: false }.
  private runGit(args: string[]): { ok: boolean; output: string } {
    try {
      const output = execFileSync("git", args, { cwd: this.context.appConfigDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10_000 });
      return { ok: true, output: output.replace(/\s+$/, "") };
    } catch (err: any) {
      const output = ((err.stdout || "") + (err.stderr || "")).toString().replace(/\s+$/, "");
      return { ok: false, output };
    }
  }

  // The project root's path relative to the git repo root, as a "prefix/" (or "" if root IS
  // the repo root) — `git status`/`git diff` report paths relative to the repo root, which is
  // not always this.context.root (e.g. a project nested inside a monorepo checkout).
  private repoRootPrefix(): string {
    const { ok, output } = this.runGit(["rev-parse", "--show-toplevel"]);
    if (!ok || !output) return "";
    const repoRoot = path.resolve(output.trim());
    const rel = path.relative(repoRoot, path.resolve(this.context.appConfigDir)).split(path.sep).join("/");
    if (!rel || rel === "." || rel.startsWith("..")) return "";
    return rel.replace(/\/$/, "") + "/";
  }

  private markerPath(): string {
    return path.join(this.context.appConfigDir, MARKER_REL_PATH);
  }

  private loadLastPackage(): LastPackage | null {
    try {
      const data = JSON.parse(fs.readFileSync(this.markerPath(), "utf8"));
      return data && typeof data.commitHash === "string" && data.commitHash ? data : null;
    } catch { return null; }
  }

  private saveLastPackage(commitHash: string, message: string): void {
    const markerPath = this.markerPath();
    fs.mkdirSync(path.dirname(markerPath), { recursive: true });
    const payload: LastPackage = { commitHash, message, packagedAt: new Date().toISOString() };
    const tmp = markerPath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2) + "\n");
    fs.renameSync(tmp, markerPath);
  }

  status() {
    const prefix = this.repoRootPrefix();

    const statusResult = this.runGit(["status", "--porcelain=v1", "."]);
    if (!statusResult.ok) return { available: false, error: statusResult.output, files: [] };
    const uncommitted: StatusEntry[] = [];
    for (const entry of parsePorcelain(statusResult.output)) {
      let filePath = entry.path;
      if (prefix) {
        if (!filePath.startsWith(prefix)) continue;
        filePath = filePath.slice(prefix.length);
      }
      if (filePath === MARKER_REL_PATH) continue;
      uncommitted.push({ ...entry, path: filePath });
    }

    // Commits made manually since the last package (if any) — these are already in history, so
    // they show up as "already committed" rather than something the next package's commit step
    // needs to touch.
    const lastPackage = this.loadLastPackage();
    const sinceCommit = lastPackage?.commitHash;
    let committedSince: StatusEntry[] = [];
    if (sinceCommit) {
      const exists = this.runGit(["cat-file", "-e", sinceCommit]).ok;
      if (exists) {
        const diffResult = this.runGit(["diff", "--name-status", `${sinceCommit}..HEAD`]);
        if (diffResult.ok) {
          for (const line of diffResult.output.split("\n")) {
            const parts = line.split("\t");
            if (parts.length < 2) continue;
            const code = parts[0][0] || "";
            let filePath = parts[parts.length - 1];
            if (prefix) {
              if (!filePath.startsWith(prefix)) continue;
              filePath = filePath.slice(prefix.length);
            }
            if (filePath === MARKER_REL_PATH) continue;
            committedSince.push({ path: filePath, status: code, label: statusLabel(code), alreadyCommitted: true });
          }
        }
      }
    }

    // A file touched both in history-since-marker and in the working tree should only appear
    // once (as uncommitted — that's its current state).
    const uncommittedPaths = new Set(uncommitted.map((f) => f.path));
    committedSince = committedSince.filter((f) => !uncommittedPaths.has(f.path));

    const branchResult = this.runGit(["rev-parse", "--abbrev-ref", "HEAD"]);
    const headResult = this.runGit(["rev-parse", "--short", "HEAD"]);
    return {
      available: true,
      branch: branchResult.ok ? branchResult.output : null,
      headHash: headResult.ok ? headResult.output : null,
      lastPackage,
      files: [...committedSince, ...uncommitted],
    };
  }

  // Package everything since the last marker: commit the selected UNCOMMITTED files (if any)
  // with the given message, then advance the package marker to the resulting HEAD — so the next
  // package's range picks up exactly where this one left off, whether the included changes came
  // from this commit or from commits made manually in between. No branch is created; this never
  // leaves the current branch.
  commit(data: { message?: unknown; paths?: unknown }) {
    const message = typeof data.message === "string" ? data.message.trim() : "";
    const paths = data.paths;
    if (!Array.isArray(paths) || !paths.every((p) => typeof p === "string" && p)) throw badRequest("paths must be a list of file paths.");

    // Reject paths that would let git resolve outside the project root (e.g. "../secrets") —
    // every path must land inside this.context.appConfigDir.
    const safePaths: string[] = [];
    for (const p of paths as string[]) {
      const rel = p.replace(/\\/g, "/").replace(/^\/+/, "");
      const resolved = path.resolve(this.context.appConfigDir, rel);
      const relCheck = path.relative(this.context.appConfigDir, resolved);
      if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) throw badRequest(`Invalid path: ${p}`);
      safePaths.push(rel);
    }

    // Only uncommitted paths need staging — a path already committed since the marker (selected
    // purely for inclusion in the summary) has nothing left for git add/commit to do.
    const prefix = this.repoRootPrefix();
    const statusResult = this.runGit(["status", "--porcelain=v1", "."]);
    const uncommittedPaths = new Set<string>();
    if (statusResult.ok) {
      for (const entry of parsePorcelain(statusResult.output)) {
        let p = entry.path;
        if (prefix) {
          if (!p.startsWith(prefix)) continue;
          p = p.slice(prefix.length);
        }
        uncommittedPaths.add(p);
      }
    }
    const toStage = safePaths.filter((p) => uncommittedPaths.has(p));

    // A selected path must be either uncommitted now, or already part of history since the last
    // marker — otherwise packaging would advance the marker (skipping it from future packages)
    // despite having done nothing with it, silently dropping it from history.
    const lastPackageCheck = this.loadLastPackage();
    const sinceCommitCheck = lastPackageCheck?.commitHash;
    const committedSincePaths = new Set<string>();
    if (sinceCommitCheck) {
      const exists = this.runGit(["cat-file", "-e", sinceCommitCheck]).ok;
      if (exists) {
        const diffResult = this.runGit(["diff", "--name-status", `${sinceCommitCheck}..HEAD`]);
        if (diffResult.ok) {
          for (const line of diffResult.output.split("\n")) {
            const parts = line.split("\t");
            if (parts.length < 2) continue;
            let p = parts[parts.length - 1];
            if (prefix) {
              if (!p.startsWith(prefix)) continue;
              p = p.slice(prefix.length);
            }
            committedSincePaths.add(p);
          }
        }
      }
    }
    const validPaths = new Set([...uncommittedPaths, ...committedSincePaths]);
    const invalidSelected = safePaths.filter((p) => !validPaths.has(p));
    if (invalidSelected.length) throw badRequest(`Not a pending or in-range change: ${invalidSelected[0]}`);

    if (toStage.length) {
      if (!message) throw badRequest("A commit message is required to commit uncommitted files.");
      const addResult = this.runGit(["add", "--", ...toStage]);
      if (!addResult.ok) throw Object.assign(new Error(`git add failed: ${addResult.output}`), { status: 500 });
      const commitResult = this.runGit(["commit", "-m", message, "--", ...toStage]);
      if (!commitResult.ok) throw Object.assign(new Error(commitResult.output || "git commit failed."), { status: 500 });
    }

    const lastPackage = this.loadLastPackage();
    let parentHash = lastPackage?.commitHash;
    if (!parentHash) {
      const parentResult = this.runGit(["rev-list", "--max-parents=0", "HEAD"]);
      parentHash = parentResult.ok && parentResult.output ? parentResult.output.split("\n")[0].slice(0, 7) : undefined;
    }

    const hashResult = this.runGit(["rev-parse", "--short", "HEAD"]);
    if (!hashResult.ok || !hashResult.output) throw Object.assign(new Error("Could not resolve HEAD after packaging."), { status: 500 });
    const commitHash = hashResult.output;
    if (!safePaths.length && !toStage.length) throw badRequest("Select at least one file to include, or make a new commit first.");

    this.saveLastPackage(commitHash, message || "(no new commit — repackaged existing commits)");
    // Commit the marker itself so it persists in history and never shows up as a stray untracked
    // file in the next status check. A small, separate bookkeeping commit on top — commitHash in
    // the response (and what the marker records) stays pinned to the real content commit, not
    // this follow-up, so "Open as Review"'s target is the user's actual change, never internal
    // bookkeeping.
    this.runGit(["add", "--", MARKER_REL_PATH]);
    this.runGit(["commit", "-m", `Track PR package marker (up to ${commitHash})`]);

    return { committed: Boolean(toStage.length), commitHash, parentHash: parentHash || null, message, paths: safePaths };
  }
}
