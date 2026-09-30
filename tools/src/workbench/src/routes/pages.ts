import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { PagesService } from "../services/PagesService.ts";
import type { DiagramService } from "../services/DiagramService.ts";

// Layout, saved data-view pages, and the ERD diagram.
export async function handlePagesRoutes(req: IncomingMessage, res: ServerResponse, url: URL, pagesService: PagesService, diagramService: DiagramService): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/layout") { send(res, 200, pagesService.getLayout()); return true; }
  if (req.method === "PUT" && url.pathname === "/layout") {
    try { send(res, 200, pagesService.updateLayout(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "GET" && url.pathname === "/pages") { send(res, 200, pagesService.listPages()); return true; }
  if (req.method === "PUT" && url.pathname.startsWith("/pages/default/")) {
    const data = await body(req);
    if (typeof data.view !== "string") { send(res, 400, { error: "view is required" }); return true; }
    try { send(res, 200, pagesService.setDefaultView(url.pathname.split("/")[3], data.view)); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "POST" && url.pathname === "/pages") {
    try { send(res, 201, pagesService.createPage(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "PATCH" && url.pathname.startsWith("/pages/")) {
    const id = decodeURIComponent(url.pathname.split("/")[2]);
    try { send(res, 200, pagesService.updatePage(id, await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "DELETE" && url.pathname.startsWith("/pages/")) {
    const id = decodeURIComponent(url.pathname.split("/")[2]);
    if (!pagesService.deletePage(id)) { send(res, 404, { error: "Page not found" }); return true; }
    send(res, 204, null);
    return true;
  }
  if (url.pathname === "/diagram" && req.method === "GET") { send(res, 200, diagramService.get()); return true; }
  if (url.pathname === "/diagram" && req.method === "PUT") {
    try { send(res, 200, diagramService.update(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  return false;
}
