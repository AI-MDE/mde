// PickerRoutes: serves the project picker page shown when a multi-project Workbench process (see
// project-bundle.ts/registry.ts/request-project.ts) receives a request with no project resolvable
// from it — no "?folder=" and no project cookie yet. Lets the person choose a previously-registered
// project or register a new one by path, then redirects into "/?folder=<id>" so the normal
// resolution path (resolveProjectForRequest) picks it up on the next request.
//
// This is deliberately its own tiny route set, same shape as wizard.ts, rather than folded into
// dispatch.ts's per-project handleDesignRequest — the picker runs BEFORE any project is known, so
// it can't depend on a Ctx at all.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send, html } from "../server/http.ts";
import { listRegisteredProjects, pruneMissingProjects, resolveRegisteredProject } from "../server/registry.ts";
import { setProjectCookie } from "../server/request-project.ts";
import { GitHubCloner, GitHubReference } from "../services/GitHubWorkspace.ts";
import { FolderBrowser } from "../services/FolderBrowser.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const pickerPublicDir = path.join(here, "..", "..", "public", "picker");

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

const SKIP = new Set(["node_modules", ".git", "app", "method", "specs", "work", "evidence", "dist", "build"]);

const hasManifest = (dir: string) => fs.existsSync(path.join(dir, "mde.json"));
// Something to browse: a folder with nothing but dotfiles (or unreadable) opens nothing (main.ts).
const hasContent = (dir: string) => { try { return fs.readdirSync(dir).some((name) => !name.startsWith(".")); } catch { return false; } };
const entryFor = (root: string | null, dir: string) => ({ name: (root ? path.relative(root, dir).split(path.sep).join("/") : "") || path.basename(dir), path: path.join(dir, "mde.json") });

/**
 * The projects under an access root, searched a few levels down: each folder holding an mde.json
 * (whose own folders are not searched), and every other folder directly under the root, browsed
 * as-is (as main.ts does for a manifest-less folder it is started on, e.g. industry-patterns),
 * unless it holds projects, which are listed instead (samples/ lists samples/hr, …). Empty
 * folders are left out. Named by their path from the root. [{ name, path }] (path = the
 * project's mde.json, which a folder browsed as-is does not have), sorted by name.
 */
export function projectsUnder(accessRoot: string, depth = 3): { name: string; path: string }[] {
  const out: { name: string; path: string }[] = [];
  const visit = (dir: string, level: number) => {
    if (hasManifest(dir)) { out.push(entryFor(accessRoot, dir)); return; }
    const before = out.length;
    if (level < depth) {
      let entries: fs.Dirent[] = [];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) if (e.isDirectory() && !e.name.startsWith(".") && !SKIP.has(e.name)) visit(path.join(dir, e.name), level + 1);
    }
    if (level === 1 && out.length === before && hasContent(dir)) out.push(entryFor(accessRoot, dir));
  };
  visit(accessRoot, 0);
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// `allows`: which projects the Workbench's configuration lets it serve (workbench-config.ts); the
// picker lists and opens only those. `readOnly` (the site preset): nothing is opened by path or
// created, so the picker offers neither; with an access root or folders, it lists the projects
// they hold rather than this machine's registry.
export interface PickerOptions {
  allows?: (project: string) => boolean;
  readOnly?: boolean;
  accessRoot?: string | null;
  folders?: string[];
  /** Where repositories opened from GitHub are cloned (GitHubWorkspace.ts); defaults from accessRoot. */
  clonesRoot?: string;
  hosted?: boolean;
}
export function createPickerRoutes({ allows = (_project: string) => true, readOnly = false, accessRoot = null, folders = [], clonesRoot, hosted = false }: PickerOptions = {}) {
  const restricted = Boolean(accessRoot) || folders.length > 0;
  // Opening from GitHub clones a new folder: not on a read-only site, and not when the configuration
  // names its project folders (a clone is never one of them).
  const cloner = new GitHubCloner(clonesRoot ?? GitHubCloner.rootFor(accessRoot));
  const canClone = !hosted && !readOnly && folders.length === 0;
  // "Open folder…" and "New folder…" browse the folders (FolderBrowser.ts), within the access root when there is one.
  const browser = new FolderBrowser(accessRoot);
  const listed = () => (folders.length
    ? folders.filter((f) => hasManifest(f) || hasContent(f)).map((f) => entryFor(accessRoot, f))
    : projectsUnder(accessRoot as string)).filter((p) => allows(p.path));
  return async function handlePickerRoutes(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (req.method === "GET" && url.pathname === "/picker.js") {
      res.statusCode = 200;
      res.setHeader("content-type", "text/javascript; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      res.end(fs.readFileSync(path.join(pickerPublicDir, "picker.js"), "utf8"));
      return true;
    }
    if (req.method === "GET" && url.pathname === "/picker.css") {
      res.statusCode = 200;
      res.setHeader("content-type", "text/css; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      res.end(fs.readFileSync(path.join(pickerPublicDir, "picker.css"), "utf8"));
      return true;
    }

    // The picker page itself — served at "/" only as a fallback (main.ts only reaches this route
    // set once project resolution already failed for "/").
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/picker")) {
      const page = fs.readFileSync(path.join(pickerPublicDir, "index.html"), "utf8");
      html(res, hosted ? page.replace("</body>", '<form method="post" action="/auth/logout" style="padding:1rem;text-align:center"><button type="submit">Sign out</button></form></body>') : page);
      return true;
    }

    if (req.method === "GET" && url.pathname === "/picker/projects") {
      if (restricted) { send(res, 200, { projects: listed(), canOpen: !readOnly, canCreate: !readOnly, canClone, clonesRoot: canClone ? cloner.root : null }); return true; }
      pruneMissingProjects();
      send(res, 200, { projects: listRegisteredProjects().filter((p) => allows(p.path)), canOpen: !readOnly, canCreate: !readOnly, canClone, clonesRoot: canClone ? cloner.root : null });
      return true;
    }

    // One folder's subfolders, for "Open folder…" and "New folder…": GET /picker/folders?path=<folder> (none: where
    // browsing starts, or near ?near=<a project's folder>) → { path, parent, project, folders: [{ name, path, project }], roots }.
    if (req.method === "GET" && url.pathname === "/picker/folders") {
      if (readOnly) { send(res, 403, { error: "This Workbench opens no folder by path." }); return true; }
      try {
        const asked = url.searchParams.get("path");
        const near = url.searchParams.get("near");
        send(res, 200, browser.list(asked || browser.start(near ? path.dirname(near.replace(/[\\/]mde\.json$/, "")) : null)));
      } catch (error) {
        send(res, (error as { status?: number }).status || 500, { error: (error as Error).message });
      }
      return true;
    }

    // Opens a workspace from GitHub (GitHubWorkspace.ts): a shallow, read-only clone under the
    // clones root, made now or refreshed, then opens the project folder in it as /picker/open opens
    // a path. { repository: "owner/repo" | a github.com URL } →
    // { project, outcome, clone, readOnly, warning? } (warning: a refresh failed, the copy is stale).
    if (req.method === "POST" && url.pathname === "/picker/github") {
      if (!canClone) { send(res, 403, { error: "This Workbench does not open repositories from GitHub." }); return true; }
      // Errors answer as JSON with their status (a bad reference 400, git failing 502), which the
      // picker shows under the field; main.ts would answer any thrown error as a bare 500.
      try {
        const data = await body(req);
        const reference = GitHubReference.parse(typeof data?.repository === "string" ? data.repository : "");
        if (!allows(cloner.cloneOf(reference))) { send(res, 403, { error: `Clones go to ${cloner.root}, which this Workbench does not serve.` }); return true; }
        const opened = await cloner.open(reference);
        const resolved = resolveRegisteredProject(opened.project, allows);
        if (!resolved) { send(res, 404, { error: `${reference} was cloned to ${opened.clone}, but ${opened.project} has nothing to open.` }); return true; }
        setProjectCookie(res, resolved);
        send(res, 200, { project: resolved, outcome: opened.outcome, clone: opened.clone, readOnly: opened.readOnly, ...(opened.warning ? { warning: opened.warning } : {}) });
      } catch (error) {
        send(res, (error as { status?: number }).status || 500, { error: (error as Error).message });
      }
      return true;
    }

    // Resolves a path (an existing mde.json file OR its folder), auto-registering it if it's new
    // to this machine's registry, and points the browser at it — for "open a project I've used
    // before on another machine/checkout" or one that predates this registry. A folder with no
    // mde.json at all doesn't resolve here (resolveRegisteredProject requires mde.json to exist);
    // that's a new application and belongs to mde workbench <folder>'s setup wizard,
    // not the picker.
    if (req.method === "POST" && url.pathname === "/picker/open") {
      const data = await body(req);
      const token = typeof data?.path === "string" ? data.path.trim() : "";
      if (!token) throw badRequest("A project path is required");
      if (!allows(token)) { send(res, 404, { error: `No mde.json found at ${token}` }); return true; }
      const resolved = resolveRegisteredProject(token, allows);
      if (!resolved) { send(res, 404, { error: `No mde.json found at ${token}` }); return true; }
      setProjectCookie(res, resolved);
      send(res, 200, { project: resolved });
      return true;
    }

    return false;
  };
}
