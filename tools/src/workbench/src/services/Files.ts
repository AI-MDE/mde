// Files: serves the Workbench's own static UI (index.html, JS/CSS assets, page-viewer shells)
// over plain filesystem GETs — not application knowledge (see FileService for that). Extracted
// from routes.js's inline static-asset branches — the WP-owned Files service named in the
// Workbench Architecture ("Server interaction"): serving the Workbench UI itself.
// Thin by design: it answers "is this a static asset request, and if so, what's the response,"
// while routes.js keeps owning request dispatch (matching this in its existing if-chain, same
// as every other route) rather than this service owning its own routing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { html } from "../server/http.ts";

/**
 * Modules the Workbench's pages import from the framework's packages, by the path they ask for: how a note's element
 * is described and found again is the UI framework's (@omnibuilder/pages/anchor), shared with the applications' pages.
 */
const PACKAGE_MODULES: Record<string, string> = {
  "/annotation-anchor.mjs": "@omnibuilder/pages/anchor",
};

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * The Workbench's own stylesheets, scripts and images (public/workbench/), served with no project:
 * they are the same for every project, so a request that carries no project (no "?folder=", and no
 * cookie: a proxy that drops Set-Cookie, a first request that races it) still gets them, instead
 * of falling through to the picker's "Not found". Pages (.html) are left to the project's routes.
 */
export function serveSharedAsset(publicDirectory: string, req: { method?: string }, res: any, url: URL): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const pathname = url.pathname.startsWith("/workbench/") ? url.pathname.slice("/workbench".length) : url.pathname;
  const fromPackage = PACKAGE_MODULES[pathname];
  if (fromPackage) {
    res.statusCode = 200;
    res.setHeader("content-type", CONTENT_TYPES[".mjs"]);
    res.setHeader("cache-control", "no-store");
    res.end(req.method === "HEAD" ? undefined : fs.readFileSync(fileURLToPath(import.meta.resolve(fromPackage))));
    return true;
  }
  const ext = path.extname(pathname).toLowerCase();
  if (!ext || ext === ".html" || !CONTENT_TYPES[ext]) return false;
  let decoded: string;
  try { decoded = decodeURIComponent(pathname); } catch { return false; }
  const asset = path.resolve(publicDirectory, "." + decoded);
  if (!asset.startsWith(publicDirectory + path.sep) || !fs.existsSync(asset) || !fs.statSync(asset).isFile()) return false;
  res.statusCode = 200;
  res.setHeader("content-type", CONTENT_TYPES[ext]);
  res.setHeader("cache-control", "no-store");
  res.end(req.method === "HEAD" ? undefined : fs.readFileSync(asset));
  return true;
}

const CONTENT_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".html": "text/html; charset=utf-8",
};

interface FilesContext {
  publicDirectory: string;
  appTestFile: string;
  // The token this project resolves by in a multi-project process (its own appConfigDir —
  // resolveRegisteredProject/resolveProjectForRequest already accept a raw path, not just a
  // registry id, so Files/Ctx never need to import registry.ts to produce one) — stamped into
  // the served shell's data-project-root so the client's EXISTING api-client.js/projectApiUrl()
  // plumbing (which already appends "?folder=<projectRoot>" to every /api/* call and the SSE URL
  // — see request-project.ts's own header comment) actually has a value to append. Before this,
  // that attribute was always statically empty (see index.html's own former comment, which
  // assumed one Workbench process ever served exactly one app).
  projectRoot?: string;
}

export class Files {
  private readonly context: FilesContext;
  constructor(context: FilesContext) { this.context = context; }

  private indexHtml(): string {
    const { publicDirectory, projectRoot } = this.context;
    const raw = fs.readFileSync(path.join(publicDirectory, "index.html"), "utf8");
    if (!projectRoot) return raw;
    return raw.replace('data-project-root=""', `data-project-root="${escapeAttr(projectRoot)}"`);
  }

  /** Returns true and writes a response if this GET matches a static asset route, false otherwise. */
  serveAsset(req: any, res: any, url: URL): boolean {
    if (req.method !== "GET") return false;
    const { publicDirectory, appTestFile } = this.context;

    if (url.pathname === "/" || url.pathname === "/workbench" || url.pathname === "/workbench/") {
      html(res, this.indexHtml());
      return true;
    }
    if (url.pathname === "/connectivity-test" && fs.existsSync(appTestFile)) {
      html(res, fs.readFileSync(appTestFile, "utf8"));
      return true;
    }

    const workbenchPath = url.pathname.startsWith("/workbench/") ? url.pathname.slice("/workbench".length) : url.pathname;
    let decoded: string;
    try { decoded = decodeURIComponent(workbenchPath); } catch { return false; } // a malformed %-escape is no asset
    const asset = path.resolve(publicDirectory, "." + decoded);
    if (asset.startsWith(publicDirectory + path.sep) && fs.existsSync(asset) && fs.statSync(asset).isFile()) {
      res.statusCode = 200;
      res.setHeader("content-type", CONTENT_TYPES[path.extname(asset).toLowerCase()] || "application/octet-stream");
      res.setHeader("cache-control", "no-store");
      res.end(fs.readFileSync(asset));
      return true;
    }
    return false;
  }
}
