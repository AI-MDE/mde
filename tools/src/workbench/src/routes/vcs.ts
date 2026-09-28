import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { VcsService } from "../services/VcsService.ts";

// PR-package endpoints (GET status, POST commit) — see VcsService.ts's header comment.
export async function handleVcsRoutes(req: IncomingMessage, res: ServerResponse, url: URL, vcs: VcsService): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/api/vcs/status") { send(res, 200, vcs.status()); return true; }
  if (req.method === "POST" && url.pathname === "/api/vcs/commit") {
    try { send(res, 200, vcs.commit(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  return false;
}
