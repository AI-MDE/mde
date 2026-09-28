// Per-request project resolution — the multi-project equivalent of workbench.old's
// _resolve_project(): read "?folder=" (a registered id OR a raw path — see registry.ts's
// resolveRegisteredProject), fall back to the project cookie, and refresh that cookie on success
// so later requests from the same browser (including ones the client never appends ?folder= to,
// e.g. relative asset fetches) keep resolving to the same project without repeating the param.
import type { IncomingMessage, ServerResponse } from "node:http";
import { registerProject, resolveRegisteredProject, type RegisteredProject } from "./registry.ts";

const PROJECT_COOKIE = "mdex-project";

function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

// Resolves the active project for this request. `explicitOnly` (matching _resolve_project's own
// flag) restricts resolution to an explicit "?folder=" and skips the cookie fallback — used for
// GET / itself, so visiting the bare root URL with no query param and no prior visit correctly
// shows the picker rather than silently reusing a stale cookie from a completely different
// browsing session days ago. Every other route (API calls, the SSE connection) wants the cookie
// fallback, since the client doesn't repeat "?folder=" on every single call.
//
// IMPORTANT: also strips "folder" from both `url` (the URL object the caller goes on to pass to
// downstream routes) AND `req.url` (which the generic Dynamic API re-parses itself, via its own
// `new URL(req.url, ...)`, rather than reusing this one) — a real bug caught by
// multi-project.test.js: GET /data/:entity forwards every query-string param straight into the
// store's list() as a field filter, so a bare "?folder=my-app" silently filtered every entity's
// list down to "records where folder = my-app" (i.e. none), the multi-project resolution
// mechanism breaking the very data it was routing to. "folder" is reserved at this layer, the
// same way "actor"/"role" are reserved as headers rather than filterable fields.
export function resolveProjectForRequest(req: IncomingMessage, res: ServerResponse, url: URL, opts: { explicitOnly?: boolean } = {}): RegisteredProject | null {
  const fromQuery = url.searchParams.get("folder");
  const token = fromQuery || (opts.explicitOnly ? null : parseCookies(req)[PROJECT_COOKIE]);
  if (fromQuery) {
    url.searchParams.delete("folder");
    const rest = url.pathname + (url.search ? url.search : "");
    req.url = rest;
  }
  if (!token) return null;
  const project = resolveRegisteredProject(token);
  if (project) setProjectCookie(res, project);
  return project;
}

export function setProjectCookie(res: ServerResponse, project: RegisteredProject): void {
  // Path=/ so the cookie applies to every route, not just the one that set it; no Max-Age, so it
  // persists for the browser session the same way workbench.old's own cookie (also no explicit
  // expiry) did — "keep serving whatever project I was last looking at" for as long as the tab
  // lives, not forever.
  res.setHeader("set-cookie", `${PROJECT_COOKIE}=${encodeURIComponent(project.path)}; Path=/; SameSite=Lax`);
}

export function clearProjectCookie(res: ServerResponse): void {
  res.setHeader("set-cookie", `${PROJECT_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`);
}

// Registers a project (from a fresh path, e.g. --project/--app at launch, or the wizard's
// onCreated handoff) and returns it — a thin re-export so callers of this module don't also need
// to import registry.ts directly for the one write operation they need.
export function registerAndResolve(appConfigPath: string): RegisteredProject {
  return registerProject(appConfigPath);
}
