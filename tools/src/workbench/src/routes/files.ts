import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { FileService } from "../services/FileService.ts";

// File serving/editing endpoints — GET/PUT /api/file, /api/file-details, /api/references,
// /api/file/history, /files/tool-for. Returns true once a route matched (and wrote a response),
// so the caller can fall through to the next route group otherwise.
export async function handleFileRoutes(req: IncomingMessage, res: ServerResponse, url: URL, fileService: FileService): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/api/file") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    const result = fileService.getFile(requested);
    if (!result) { send(res, 404, { error: "Not found" }); return true; }
    if ("error" in result) { send(res, result.error, { error: result.message }); return true; }
    send(res, 200, result);
    return true;
  }
  // Raw bytes of an image file, for the doc viewer's inline preview. Image types only (anything
  // else 404s); "sandbox" + nosniff keep a directly-opened .svg from running script.
  if (req.method === "GET" && url.pathname === "/api/file-raw") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    const image = fileService.readImage(requested);
    if (!image) { send(res, 404, { error: "Not found" }); return true; }
    res.writeHead(200, { "content-type": image.contentType, "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox" });
    res.end(image.buffer);
    return true;
  }
  if (req.method === "PUT" && url.pathname === "/api/file") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    const data = await body(req);
    if (typeof data.content !== "string") { send(res, 400, { error: "content is required" }); return true; }
    if (typeof data.version !== "string" || !data.version) { send(res, 428, { error: "A document version is required; reload before saving" }); return true; }
    const result = fileService.putFile(requested, data.content, data.version);
    if ("error" in result) { send(res, result.error, { error: result.message }); return true; }
    send(res, 200, result);
    return true;
  }
  if (req.method === "GET" && url.pathname === "/api/file-details") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    const result = fileService.fileDetails(requested);
    if (!result) { send(res, 404, { error: "Not found" }); return true; }
    send(res, 200, result);
    return true;
  }
  if (req.method === "GET" && url.pathname === "/api/references") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    send(res, 200, fileService.references(requested));
    return true;
  }
  if (req.method === "GET" && url.pathname === "/api/file/history") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    const result = fileService.fileHistory(requested);
    if ("error" in result) { send(res, result.error, { error: result.message }); return true; }
    send(res, 200, result);
    return true;
  }
  if (req.method === "GET" && url.pathname === "/files/tool-for") {
    const requested = url.searchParams.get("path");
    if (!requested) { send(res, 400, { error: "path is required" }); return true; }
    send(res, 200, fileService.toolFor(requested));
    return true;
  }
  return false;
}
