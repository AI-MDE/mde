import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { ArchitectureService } from "../services/ArchitectureService.ts";
import type { RolesService } from "../services/RolesService.ts";

interface UiModes { specMode: boolean; dataMode: boolean; designEditorMode: boolean; }
interface AppMeta {
  uiModes: UiModes;
  packageInfo: { version: string };
  startupNumber: number;
  instanceId: string;
  appConfigPath: string;
}

// App-level metadata: ui-modes (button/tab visibility flags), version, and the "Live App"
// iframe target — small, config-only endpoints with no service class of their own.
export async function handleMiscRoutes(
  req: IncomingMessage, res: ServerResponse, url: URL,
  architectureService: ArchitectureService, rolesService: RolesService, appMeta: AppMeta,
): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/api/ui-modes") { send(res, 200, appMeta.uiModes); return true; }
  if (req.method === "GET" && url.pathname === "/api/version") {
    send(res, 200, { version: appMeta.packageInfo.version, startupNumber: appMeta.startupNumber, instanceId: appMeta.instanceId, appConfigPath: appMeta.appConfigPath });
    return true;
  }
  // "Live App" iframe target — workbench's own backend IS the running app (it serves the Dynamic
  // API/instance data directly), so this just points the iframe at workbench's own origin.
  if (req.method === "GET" && url.pathname === "/api/app/view") {
    const selfUrl = `${url.protocol}//${req.headers.host}/`;
    send(res, 200, { available: true, url: selfUrl });
    return true;
  }
  if (req.method === "GET" && url.pathname === "/architecture") { send(res, 200, architectureService.get()); return true; }
  if (req.method === "PATCH" && url.pathname === "/architecture") {
    try { send(res, 200, architectureService.update(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "GET" && url.pathname === "/roles") { send(res, 200, rolesService.get()); return true; }
  if (req.method === "PATCH" && url.pathname === "/roles") {
    try { send(res, 200, rolesService.update(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  return false;
}
