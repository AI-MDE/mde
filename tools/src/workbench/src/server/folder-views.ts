// A project's folder views: the page a tree folder opens when clicked (workbench.json "views":
// { "<folder>": "<page.md>" }), shown and changed on the Settings page.
//
//   GET /api/folder-views   the built-in ones (the Workbench's own workbench.json, beside its views/)
//                           and the project's own, which override a built-in one for the same folder
//   PUT /api/folder-views   { views: { "<folder>": "<page.md>" } }: the project's own, all of them
//   POST /api/folder-views/copy  { folder }: the project's own copy of that folder's built-in page,
//                           in its views/, to edit (copyBuiltIn); answers the views and `copied`
//
// A page is viewed and edited in the document viewer: `page` is relative to the project (a
// built-in one too, ../ and all, the same path the tree opens it by).
//
// Saved in the project's workbench.json (ctx.appConfigPath, created when missing); every other key
// in it is kept. Applied at once: the tree reads ctx.views on every request, and the file watcher
// re-reads them when the file is changed by hand (reload()). A folder and a page are paths relative
// to the project, inside it; a page is a Markdown file. A Workbench that does not edit (the edit
// plugin off, a read-only clone) refuses the PUT before it reaches here (project-bundle.ts).
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "./http.ts";

export const FolderViewSource = { BuiltIn: "built-in", Project: "project" } as const;
export type FolderViewSource = typeof FolderViewSource[keyof typeof FolderViewSource];

/** What FolderViews reads and keeps current: views is the one the tree reads, replaced on change. */
export interface FolderViewsContext {
  appConfigDir: string;
  appConfigPath: string;
  builtInViews: Record<string, string>;
  views: Record<string, string>;
  uiModes: { edit: boolean };
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class FolderViews {
  private readonly ctx: FolderViewsContext;

  constructor(ctx: FolderViewsContext) {
    this.ctx = ctx;
  }

  /** A folder key as the tree compares it: forward slashes, no "./" prefix, no trailing slash. */
  static normalizeKey(key: string): string {
    return key.replace(/\\/g, "/").replace(/\/+$/, "").replace(/^\.\//, "");
  }

  /** A workbench.json's own views, keys normalized, empty pages left out. */
  static ownOf(raw: any): Record<string, string> {
    return Object.fromEntries(
      Object.entries(raw?.views || {})
        .filter(([, page]) => typeof page === "string" && (page as string).trim())
        .map(([folder, page]) => [FolderViews.normalizeKey(folder), page as string]),
    );
  }

  describe() {
    const own = FolderViews.ownOf(this.readRaw());
    // As the tree sends it (NavigationService.tree): relative to the project, absolute only on another drive.
    const relative = (absolute: string) => {
      const rel = path.relative(this.ctx.appConfigDir, absolute);
      return path.isAbsolute(rel) ? absolute : rel.split(path.sep).join("/");
    };
    const exists = (page: string) => fs.existsSync(path.resolve(this.ctx.appConfigDir, page));
    const folderExists = (folder: string) => fs.existsSync(path.resolve(this.ctx.appConfigDir, folder));
    return {
      file: this.ctx.appConfigPath,
      exists: fs.existsSync(this.ctx.appConfigPath),
      canSave: this.ctx.uiModes.edit,
      builtIn: Object.entries(this.ctx.builtInViews).map(([folder, page]) => ({
        folder, page: relative(page), source: FolderViewSource.BuiltIn, overridden: folder in own, missing: !exists(page) || !folderExists(folder),
      })),
      own: Object.entries(own).map(([folder, page]) => ({
        folder, page, source: FolderViewSource.Project, overrides: folder in this.ctx.builtInViews, missing: !exists(page) || !folderExists(folder),
      })),
    };
  }

  /** Replaces the project's own views with these, writes workbench.json, and applies them. */
  save(change: { views?: unknown }) {
    if (!change || typeof change !== "object" || !change.views || typeof change.views !== "object" || Array.isArray(change.views)) {
      throw badRequest("Send { views: { \"<folder>\": \"<page.md>\" } }.");
    }
    const views: Record<string, string> = {};
    for (const [folder, page] of Object.entries(change.views as Record<string, unknown>)) {
      const key = FolderViews.normalizeKey(String(folder).trim());
      this.checkInside(key, "folder");
      if (typeof page !== "string" || !page.trim()) throw badRequest(`The folder ${key} needs a page.`);
      const target = page.trim().replace(/\\/g, "/");
      this.checkInside(target, "page");
      if (!/\.md$/i.test(target)) throw badRequest(`A folder's page is a Markdown file (.md), not ${target}.`);
      if (key in views) throw badRequest(`The folder ${key} is listed twice.`);
      views[key] = target;
    }
    const raw = this.readRaw();
    const next = { ...raw, views: Object.keys(views).length ? views : undefined };
    fs.mkdirSync(path.dirname(this.ctx.appConfigPath), { recursive: true });
    const tmp = `${this.ctx.appConfigPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
    fs.renameSync(tmp, this.ctx.appConfigPath);
    this.apply(views);
    return this.describe();
  }

  /** Re-reads the project's own views after workbench.json changed on disk. */
  reload() {
    try { this.apply(FolderViews.ownOf(this.readRaw())); }
    catch (error) { console.warn("[workbench] workbench.json changed but its views could not be re-read:", (error as Error).message); }
  }

  /**
   * Gives a folder the project's own copy of its built-in page, to edit: copied into the project's
   * views/ (a name not yet taken), and the folder's view set to it. A built-in page is the
   * Workbench's own, shared by every project, so it is never edited in place.
   */
  copyBuiltIn(change: { folder?: unknown }) {
    const folder = FolderViews.normalizeKey(String(change?.folder ?? "").trim());
    const source = this.ctx.builtInViews[folder];
    if (!source) throw badRequest(`No built-in view for the folder ${folder || "(none)"}.`);
    if (!fs.existsSync(source)) throw Object.assign(new Error(`The built-in page ${source} is missing.`), { status: 404 });
    const base = path.basename(source, ".md");
    let page = `views/${base}.md`;
    for (let n = 2; fs.existsSync(path.join(this.ctx.appConfigDir, page)); n++) page = `views/${base}-${n}.md`;
    fs.mkdirSync(path.join(this.ctx.appConfigDir, "views"), { recursive: true });
    fs.copyFileSync(source, path.join(this.ctx.appConfigDir, page));
    const own = FolderViews.ownOf(this.readRaw());
    return { ...this.save({ views: { ...own, [folder]: page } }), copied: page };
  }

  /** GET and PUT /api/folder-views, POST /api/folder-views/copy; false for any other request. */
  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (url.pathname !== "/api/folder-views" && url.pathname !== "/api/folder-views/copy") return false;
    try {
      if (url.pathname === "/api/folder-views/copy") {
        if (req.method === "POST") send(res, 200, this.copyBuiltIn(await body(req)));
        else send(res, 405, { error: "POST" });
        return true;
      }
      if (req.method === "GET") { send(res, 200, this.describe()); return true; }
      if (req.method === "PUT") { send(res, 200, this.save(await body(req))); return true; }
      send(res, 405, { error: "GET or PUT" });
    } catch (error) {
      send(res, (error as { status?: number }).status || 500, { error: (error as Error).message });
    }
    return true;
  }

  // The tree's views: the built-in ones, then the project's own over them.
  private apply(own: Record<string, string>) {
    this.ctx.views = { ...this.ctx.builtInViews, ...own };
  }

  // A path relative to the project and inside it.
  private checkInside(relativePath: string, what: string) {
    if (!relativePath) throw badRequest(`A ${what} is needed.`);
    if (path.isAbsolute(relativePath) || /^[a-z]:/i.test(relativePath)) throw badRequest(`A ${what} is relative to the project, not ${relativePath}.`);
    const resolved = path.resolve(this.ctx.appConfigDir, relativePath);
    const inside = path.relative(this.ctx.appConfigDir, resolved);
    if (!inside || inside.startsWith("..") || path.isAbsolute(inside)) throw badRequest(`The ${what} ${relativePath} is not inside the project.`);
  }

  // workbench.json's contents; {} when there is none. A file that is not JSON is fixed by hand.
  private readRaw(): any {
    if (!fs.existsSync(this.ctx.appConfigPath)) return {};
    try { return JSON.parse(fs.readFileSync(this.ctx.appConfigPath, "utf8")) || {}; }
    catch (error) { throw Object.assign(new Error(`${this.ctx.appConfigPath} could not be read: ${(error as Error).message}`), { status: 409 }); }
  }
}
