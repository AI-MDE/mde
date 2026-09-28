import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { DesignService } from "../services/DesignService.ts";

// Entity/use-case schema design PATCHes.
export async function handleDesignRoutes(req: IncomingMessage, res: ServerResponse, url: URL, designService: DesignService): Promise<boolean> {
  if (req.method === "PATCH" && url.pathname.startsWith("/model/") && url.pathname.endsWith("/design")) {
    const name = decodeURIComponent(url.pathname.split("/")[2]);
    // entityDesign.update throws EntityDesignError with a .violations array on validation
    // failure — preserved here the same way runtime's own outer route wrapper formats it
    // ({error, violations}), since this catch now sits between that throw and the client.
    try { send(res, 200, designService.updateEntity(name, await body(req))); }
    catch (e: any) { send(res, e.status || 400, { error: e.message, violations: e.violations || [] }); }
    return true;
  }
  if (req.method === "PATCH" && url.pathname.startsWith("/use-cases/") && url.pathname.endsWith("/design")) {
    const originalName = decodeURIComponent(url.pathname.split("/")[2]);
    try { send(res, 200, designService.updateUseCase(originalName, await body(req))); }
    catch (e: any) { send(res, e.status || 400, { error: e.message, violations: e.violations || [] }); }
    return true;
  }
  return false;
}
