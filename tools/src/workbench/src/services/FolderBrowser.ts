// FolderBrowser: the folders of this machine, one level at a time, for the project switcher's "Open folder…" and
// "New folder…" (a browser can't choose an absolute path itself). It lists a folder's subfolders, marking those that
// are MDE projects (an mde.json), and its parent; within the Workbench's access root when the configuration has one,
// never above it. Hidden folders and the ones a project never is (node_modules, .git) are left out.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type FolderEntry = { name: string; path: string; project: boolean };
export type FolderListing = { path: string; parent: string | null; project: boolean; folders: FolderEntry[]; roots: string[] };

export class FolderBrowser {
  /** Folders never offered: dependencies and tool caches, never a project. */
  static readonly SKIP: ReadonlySet<string> = new Set(["node_modules", "$RECYCLE.BIN", "System Volume Information"]);
  readonly #root: string | null;

  /** `accessRoot`: the folder the Workbench serves projects inside (none: the whole machine). */
  constructor(accessRoot: string | null) {
    this.#root = accessRoot ? path.resolve(accessRoot) : null;
  }

  /** Where browsing starts: the access root, else the folder given, else the home folder. */
  start(given?: string | null): string {
    if (given && this.#within(path.resolve(given)) && FolderBrowser.#isFolder(path.resolve(given))) return path.resolve(given);
    return this.#root ?? os.homedir();
  }

  /** One folder: its subfolders (projects marked), its parent within reach, and the drives to start from (no access root, Windows). */
  list(folder: string): FolderListing {
    const at = path.resolve(folder);
    if (!this.#within(at)) throw Object.assign(new Error(`${at} is outside the folder this Workbench serves (${this.#root})`), { status: 403 });
    if (!FolderBrowser.#isFolder(at)) throw Object.assign(new Error(`No folder ${at}`), { status: 404 });
    let entries: fs.Dirent[] = [];
    try { entries = fs.readdirSync(at, { withFileTypes: true }); } catch { /* unreadable: no subfolders */ }
    const folders = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith(".") && !FolderBrowser.SKIP.has(e.name))
      .map((e) => { const p = path.join(at, e.name); return { name: e.name, path: p, project: FolderBrowser.#isProject(p) }; })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    const up = path.dirname(at);
    const parent = up !== at && this.#within(up) ? up : null;
    return { path: at, parent, project: FolderBrowser.#isProject(at), folders, roots: this.#roots() };
  }

  #within(p: string): boolean {
    if (!this.#root) return true;
    const rel = path.relative(this.#root, p);
    return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
  }

  /** The drives of a Windows machine, to move between them; none elsewhere, or within an access root. */
  #roots(): string[] {
    if (this.#root || process.platform !== "win32") return [];
    return "CDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((d) => `${d}:\\`).filter((d) => FolderBrowser.#isFolder(d));
  }

  static #isFolder(p: string): boolean { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
  static #isProject(p: string): boolean { return fs.existsSync(path.join(p, "mde.json")); }
}
