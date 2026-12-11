// HTML pages in a project (prototypes, generated reports, coverage reports, the Meta-model view)
// are shown rendered, not as source. The doc viewer embeds them in an <iframe> whose src is a
// path-based URL, /view/<project>/<path>, so the page's own relative links (its CSS, scripts,
// images, other pages beside it) resolve to further /view/ URLs in the same folder. <project> is
// the project's mde.json path, base64url-encoded: a sandboxed page has an opaque origin and gets
// no project cookie, so the project has to travel in the URL itself.
//
// Isolation: every response carries CSP "sandbox allow-scripts allow-forms allow-popups" (and the
// iframe has the same sandbox attribute), so a page can run its own scripts but never with the
// Workbench's origin: it cannot read the Workbench API, its cookies, or the viewer around it.
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolveRegisteredProject } from "../server/registry.ts";
import { withinRoot } from "../server/root-boundary.mjs";

export const PAGE_VIEW_PREFIX = "/view/";

// What a page may load from its folder. Anything else (and any dot-path, e.g. .env) is a 404.
const PAGE_CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".map": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".ico": "image/x-icon", ".bmp": "image/bmp",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
};

export const isPageFile = (file: string) => /\.html?$/i.test(file);

// The iframe src for a project file: /view/<encoded mde.json path>/<project-relative path>.
export function pageViewUrl(projectDir: string, relPath: string): string {
  const token = Buffer.from(path.join(projectDir, "mde.json")).toString("base64url");
  return PAGE_VIEW_PREFIX + token + "/" + relPath.split(/[\\/]+/).filter(Boolean).map(encodeURIComponent).join("/");
}

export function servePageView(req: IncomingMessage, res: ServerResponse, url: URL, allows?: (project: string) => boolean): boolean {
  if (req.method !== "GET" || !url.pathname.startsWith(PAGE_VIEW_PREFIX)) return false;
  const notFound = () => { res.statusCode = 404; res.setHeader("content-type", "text/plain; charset=utf-8"); res.end("Not found"); return true; };
  const [token, ...segments] = url.pathname.slice(PAGE_VIEW_PREFIX.length).split("/");
  let manifestPath: string;
  try { manifestPath = Buffer.from(token || "", "base64url").toString("utf8"); } catch { return notFound(); }
  const project = resolveRegisteredProject(manifestPath, allows);
  if (!project) return notFound();
  const projectDir = path.dirname(path.resolve(project.path));
  let parts: string[];
  try { parts = segments.map(decodeURIComponent); } catch { return notFound(); }
  if (!parts.length || parts.some((p) => !p || p.startsWith(".") || /[\\/]/.test(p))) return notFound();
  const file = path.resolve(projectDir, ...parts);
  if (!withinRoot(projectDir, file)) return notFound();
  const contentType = PAGE_CONTENT_TYPES[path.extname(file).toLowerCase()];
  if (!contentType || !fs.existsSync(file) || !fs.statSync(file).isFile()) return notFound();
  res.writeHead(200, {
    "content-type": contentType,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox allow-scripts allow-forms allow-popups",
  });
  res.end(fs.readFileSync(file));
  return true;
}
