import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { PageAnnotationsService } from "../services/PageAnnotationsService.ts";
import type { Annotations } from "../services/Annotations.ts";

// Page-anchored annotations (/api/annotations/*, /api/annotation-screenshot) and target-scoped
// design notes (/notes/*) — two distinct concepts (see PageAnnotationsService's and
// Annotations.ts's own header comments) that both happen to be "comments about the app," so
// they're dispatched from one route module for discoverability.
export async function handleAnnotationRoutes(
  req: IncomingMessage, res: ServerResponse, url: URL,
  pageAnnotations: PageAnnotationsService, notes: Annotations,
): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/api/annotation-screenshot") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    const result = pageAnnotations.readScreenshot(requested);
    if (!result) { send(res, 404, { error: "Not found" }); return true; }
    res.writeHead(200, { "content-type": result.contentType, "cache-control": "no-store" });
    res.end(result.buffer);
    return true;
  }
  if (url.pathname === "/api/annotations") {
    const destination = url.searchParams.get("destination") || "";
    if (req.method === "GET") { send(res, 200, pageAnnotations.list(destination)); return true; }
    if (req.method === "POST") {
      const data = await body(req);
      if (!data.pagePath || !data.note?.trim()) { send(res, 400, { error: "pagePath and note are required" }); return true; }
      send(res, 201, pageAnnotations.create(destination, data));
      return true;
    }
    if (req.method === "PUT") {
      const data = await body(req);
      send(res, 200, pageAnnotations.replace(destination, Array.isArray(data.annotations) ? data.annotations : []));
      return true;
    }
    return false;
  }
  if (req.method === "DELETE" && url.pathname.startsWith("/api/annotations/")) {
    const id = decodeURIComponent(url.pathname.slice("/api/annotations/".length));
    if (!pageAnnotations.remove(id)) { send(res, 404, { error: "Not found" }); return true; }
    send(res, 204, null);
    return true;
  }
  if (url.pathname === "/notes" && req.method === "GET") { send(res, 200, notes.list(url.searchParams.get("target") || undefined)); return true; }
  if (url.pathname === "/notes" && req.method === "POST") {
    try { send(res, 201, notes.create(await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "PATCH" && url.pathname.startsWith("/notes/")) {
    const id = decodeURIComponent(url.pathname.split("/")[2]);
    try { send(res, 200, notes.update(id, await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  if (req.method === "DELETE" && url.pathname.startsWith("/notes/")) {
    const id = decodeURIComponent(url.pathname.split("/")[2]);
    try { notes.remove(id); send(res, 204, null); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  return false;
}
