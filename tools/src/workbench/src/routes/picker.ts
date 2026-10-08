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

const here = path.dirname(fileURLToPath(import.meta.url));
const pickerPublicDir = path.join(here, "..", "..", "public", "picker");

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

// `allows`: which projects the Workbench's configuration lets it serve (workbench-config.ts); the
// picker lists and opens only those.
export function createPickerRoutes({ allows = (_project: string) => true }: { allows?: (project: string) => boolean } = {}) {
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
      html(res, fs.readFileSync(path.join(pickerPublicDir, "index.html"), "utf8"));
      return true;
    }

    if (req.method === "GET" && url.pathname === "/picker/projects") {
      pruneMissingProjects();
      send(res, 200, { projects: listRegisteredProjects().filter((p) => allows(p.path)) });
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
      const resolved = resolveRegisteredProject(token);
      if (!resolved) { send(res, 404, { error: `No mde.json found at ${token}` }); return true; }
      setProjectCookie(res, resolved);
      send(res, 200, { project: resolved });
      return true;
    }

    return false;
  };
}
