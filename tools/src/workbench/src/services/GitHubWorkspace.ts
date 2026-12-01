// Opening a workspace from GitHub: the picker and the project switcher take a GitHub reference,
// the Workbench clones the repository to a folder on this machine, and the clone opens like any
// project opened by path (registry.ts registers it, the picker lists it from then on).
//
// A reference may be:
//   owner/repo
//   https://github.com/owner/repo(.git)
//   https://github.com/owner/repo/tree/<branch>[/<folder in the repository>]
//   git@github.com:owner/repo(.git)
// The folder in the repository is where the project is (its mde.json), for a repository that
// holds more than one; without it, the repository's top folder is the project. In a /tree/ URL the
// first segment after /tree/ is taken as the branch (a branch with a "/" in its name needs a clone
// by hand).
//
// Where clones go: <clones root>/<owner>/<repo> (or <repo>@<branch> for a named branch). The
// clones root is the Workbench configuration's accessRoot + "/github" when it has one (so the
// clone is a project the configuration allows), else ~/.mdex/clones (MDEX_CLONES_DIR overrides it).
//
// A clone is shallow and read-only: `git clone --depth 1` (the latest commit only: fast and
// small), marked by a file in its .git folder (READ_ONLY_MARKER), which context.ts reads to turn
// the edit plugin off for that project alone. Opening it again from GitHub refreshes it to the
// branch's latest commit (fetch --depth 1, reset --hard): nothing in it is anyone's work to keep.
// What a reader may still write in a read-only project (annotations, notes, reviews) survives a
// refresh when it is in an untracked file, and is overwritten when it is in a tracked one. A
// refresh that fails (offline) opens the copy as it was, with a warning.
//
// A folder there that is a git clone without the marker (one made by hand, or before clones were
// shallow) is someone's own: opened as it is, editable, never refreshed.
//
// Git runs as a child process with the person's own git credentials (a private repository clones
// if their git can reach it). It never prompts (GIT_TERMINAL_PROMPT=0): a missing credential is an
// error, not a hung request. A clone goes to a temporary folder first and is renamed into place, so
// a failed one leaves nothing behind.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const CloneOutcome = {
  /** Cloned now. */
  Cloned: "cloned",
  /** A read-only clone already there, refreshed to the branch's latest commit. */
  Refreshed: "refreshed",
  /** A read-only clone already there that could not be refreshed: opened as it was. */
  Stale: "stale",
  /** A clone already there that is not one of ours: opened as it is. */
  Reused: "reused",
} as const;
export type CloneOutcome = typeof CloneOutcome[keyof typeof CloneOutcome];

export const GitHubProtocol = { Https: "https", Ssh: "ssh" } as const;
export type GitHubProtocol = typeof GitHubProtocol[keyof typeof GitHubProtocol];

class GitHubReferenceError extends Error {
  status = 400;
}

/** A repository on GitHub, a branch of it, and the folder in it that is the project. */
export class GitHubReference {
  static readonly OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
  static readonly REPO = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;
  static readonly BRANCH = /^[A-Za-z0-9_][A-Za-z0-9._\/-]{0,199}$/;
  static readonly SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9 ._-]*$/;

  readonly owner: string;
  readonly repo: string;
  readonly branch: string | null;
  readonly folder: string;
  readonly protocol: GitHubProtocol;

  constructor(owner: string, repo: string, branch: string | null, folder: string, protocol: GitHubProtocol) {
    this.owner = owner;
    this.repo = repo;
    this.branch = branch;
    this.folder = folder;
    this.protocol = protocol;
  }

  /** Reads a reference as typed; throws (status 400) when it is not one. */
  static parse(input: string): GitHubReference {
    const text = String(input || "").trim();
    if (!text) throw new GitHubReferenceError("A GitHub repository is required (owner/repo or its URL).");
    const ssh = /^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(text);
    if (ssh) return GitHubReference.checked(ssh[1], ssh[2], null, [], GitHubProtocol.Ssh, text);
    let rest: string;
    if (/^[A-Za-z0-9][A-Za-z0-9-]*\/[^/]+$/.test(text) && !text.includes(":")) rest = text;
    else {
      let url: URL;
      try { url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`); }
      catch { throw new GitHubReferenceError(`Not a GitHub repository: ${text}`); }
      if (!["https:", "http:"].includes(url.protocol) || !/^(www\.)?github\.com$/i.test(url.hostname)) {
        throw new GitHubReferenceError(`Only github.com repositories can be opened: ${text}`);
      }
      rest = url.pathname.replace(/^\/+|\/+$/g, "");
    }
    let parts: string[];
    try { parts = rest.split("/").map((p) => decodeURIComponent(p)); }
    catch { throw new GitHubReferenceError(`Not a GitHub repository: ${text}`); }
    if (parts.length < 2) throw new GitHubReferenceError(`Name the repository as owner/repo: ${text}`);
    const [owner, rawRepo, kind, branch, ...folder] = parts;
    const repo = rawRepo.replace(/\.git$/i, "");
    if (kind === undefined) return GitHubReference.checked(owner, repo, null, [], GitHubProtocol.Https, text);
    if (kind !== "tree" || !branch) throw new GitHubReferenceError(`Use the repository's URL, or a /tree/<branch>/<folder> URL: ${text}`);
    return GitHubReference.checked(owner, repo, branch, folder, GitHubProtocol.Https, text);
  }

  private static checked(owner: string, repo: string, branch: string | null, folder: string[], protocol: GitHubProtocol, text: string): GitHubReference {
    if (!GitHubReference.OWNER.test(owner)) throw new GitHubReferenceError(`Not a GitHub owner: ${owner} (${text})`);
    if (!GitHubReference.REPO.test(repo) || repo === "." || repo === "..") throw new GitHubReferenceError(`Not a GitHub repository name: ${repo} (${text})`);
    if (branch !== null && (!GitHubReference.BRANCH.test(branch) || branch.includes("..") || branch.endsWith("/") || branch.endsWith(".lock"))) {
      throw new GitHubReferenceError(`Not a branch name: ${branch} (${text})`);
    }
    const segments = folder.filter(Boolean);
    for (const segment of segments) {
      if (!GitHubReference.SEGMENT.test(segment)) throw new GitHubReferenceError(`Not a folder in the repository: ${segments.join("/")} (${text})`);
    }
    return new GitHubReference(owner, repo, branch, segments.join("/"), protocol);
  }

  /** What git clones: the same protocol the reference was given in. */
  get cloneUrl(): string {
    return this.protocol === GitHubProtocol.Ssh ? `git@github.com:${this.owner}/${this.repo}.git` : `https://github.com/${this.owner}/${this.repo}.git`;
  }

  /** The clone's folder under the clones root: owner/repo, or owner/repo@branch. */
  get cloneFolder(): string {
    const name = this.branch ? `${this.repo}@${this.branch.replace(/\//g, "~")}` : this.repo;
    return path.join(this.owner, name);
  }

  toString(): string {
    return `${this.owner}/${this.repo}${this.branch ? `@${this.branch}` : ""}${this.folder ? `:${this.folder}` : ""}`;
  }
}

export interface CloneResult {
  reference: GitHubReference;
  /** The clone's top folder. */
  clone: string;
  /** The project's folder: the clone, or the folder in it the reference names. */
  project: string;
  outcome: CloneOutcome;
  /** Read-only: a shallow clone the Workbench made (not someone's own clone). */
  readOnly: boolean;
  /** Why a stale clone could not be refreshed. */
  warning?: string;
}

/** Clones GitHub repositories under one clones root, and finds the ones already there. */
export class GitHubCloner {
  static readonly TIMEOUT_MS = 5 * 60_000;
  /** In a clone's .git folder: the clone is a read-only one the Workbench made. */
  static readonly READ_ONLY_MARKER = "mde-read-only-clone.json";

  /**
   * Whether a project folder is in a read-only clone: the nearest folder up from it with a .git
   * folder holds the marker. context.ts turns the edit plugin off for such a project.
   */
  static isReadOnly(projectDir: string): boolean {
    let dir = path.resolve(projectDir);
    for (;;) {
      const git = path.join(dir, ".git");
      if (fs.existsSync(git)) return fs.existsSync(path.join(git, GitHubCloner.READ_ONLY_MARKER));
      const parent = path.dirname(dir);
      if (parent === dir) return false;
      dir = parent;
    }
  }

  readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  /** The clones root for a Workbench configuration: inside its accessRoot when it has one. */
  static rootFor(accessRoot: string | null): string {
    if (accessRoot) return path.join(accessRoot, "github");
    const override = process.env.MDEX_CLONES_DIR;
    return override ? path.resolve(override) : path.join(os.homedir(), ".mdex", "clones");
  }

  /** Where a reference's clone is (or would be). */
  cloneOf(reference: GitHubReference): string {
    return path.join(this.root, reference.cloneFolder);
  }

  /**
   * Clones the reference (shallow, read-only), refreshes the read-only clone already there, or
   * opens someone's own clone as it is; the project folder must exist in it.
   */
  async open(reference: GitHubReference): Promise<CloneResult> {
    const clone = this.cloneOf(reference);
    let outcome: CloneOutcome;
    let warning: string | undefined;
    if (!fs.existsSync(clone)) {
      await this.cloneInto(reference, clone);
      outcome = CloneOutcome.Cloned;
    } else if (!fs.existsSync(path.join(clone, ".git"))) {
      throw Object.assign(new Error(`${clone} exists but is not a git clone; move it aside to clone ${reference} there.`), { status: 409 });
    } else if (!GitHubCloner.isReadOnly(clone)) {
      outcome = CloneOutcome.Reused;
    } else {
      try {
        await this.refresh(clone);
        outcome = CloneOutcome.Refreshed;
      } catch (error) {
        outcome = CloneOutcome.Stale;
        warning = `Could not refresh ${reference} (${(error as Error).message}); opening the copy from its last refresh.`;
      }
    }
    const project = reference.folder ? path.join(clone, ...reference.folder.split("/")) : clone;
    if (!fs.statSync(project, { throwIfNoEntry: false })?.isDirectory()) {
      throw Object.assign(new Error(`The repository has no folder ${reference.folder}.`), { status: 404 });
    }
    return { reference, clone, project, outcome, readOnly: GitHubCloner.isReadOnly(clone), ...(warning ? { warning } : {}) };
  }

  /** A read-only clone to its branch's latest commit: tracked files as on GitHub, untracked kept. */
  private async refresh(clone: string): Promise<void> {
    await this.git(["-C", clone, "fetch", "--quiet", "--depth", "1", "origin"]);
    await this.git(["-C", clone, "reset", "--quiet", "--hard", "@{upstream}"]);
  }

  private async cloneInto(reference: GitHubReference, clone: string): Promise<void> {
    fs.mkdirSync(path.dirname(clone), { recursive: true });
    const partial = `${clone}.partial-${process.pid}-${Date.now()}`;
    const args = ["clone", "--quiet", "--depth", "1", ...(reference.branch ? ["--branch", reference.branch] : []), "--", reference.cloneUrl, partial];
    try {
      await this.git(args);
      const marker = { repository: `${reference.owner}/${reference.repo}`, branch: reference.branch, clonedAt: new Date().toISOString() };
      fs.writeFileSync(path.join(partial, ".git", GitHubCloner.READ_ONLY_MARKER), JSON.stringify(marker, null, 2) + "\n");
      fs.renameSync(partial, clone);
    } catch (error) {
      fs.rmSync(partial, { recursive: true, force: true });
      // The same repository cloned twice at once: the first one in place is the clone.
      if (fs.existsSync(path.join(clone, ".git"))) return;
      throw error;
    }
  }

  private git(args: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      execFile("git", args, {
        timeout: GitHubCloner.TIMEOUT_MS, windowsHide: true, maxBuffer: 4 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" },
      }, (error, _stdout, stderr) => {
        if (!error) { resolve(); return; }
        const detail = String(stderr || "").trim().split(/\r?\n/).filter(Boolean).pop() || error.message;
        const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
        const command = args[0] === "-C" ? args[2] : args[0];
        reject(Object.assign(new Error(missing ? "git is not installed or not on the PATH." : `git ${command} failed: ${detail}`), { status: 502 }));
      });
    });
  }
}
