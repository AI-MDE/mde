import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send, HttpError } from "../../server/http.ts";
import type { PageAnnotationsService, Annotation } from "./PageAnnotationsService.ts";
import type { NotesService } from "./NotesService.ts";

/**
 * The annotations component's HTTP routes: page-anchored annotations (/api/annotations/*,
 * /api/annotation-screenshot) and notes on a named target (/notes/*). Two concepts, both comments
 * about the application, served from one place.
 */
export class AnnotationRoutes {
  private readonly pageAnnotations: PageAnnotationsService;
  private readonly notes: NotesService;

  constructor(pageAnnotations: PageAnnotationsService, notes: NotesService) {
    this.pageAnnotations = pageAnnotations;
    this.notes = notes;
  }

  /** True when the request is on this component's paths. */
  owns(url: URL): boolean {
    return url.pathname.startsWith("/api/annotation") || url.pathname === "/notes" || url.pathname.startsWith("/notes/");
  }

  /** Writes the response and returns true when the request is one of these routes; false otherwise. */
  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (!this.owns(url)) return false;
    if (url.pathname.startsWith("/api/annotation")) return this.handlePageAnnotation(req, res, url);
    return this.handleNote(req, res, url);
  }

  private async handlePageAnnotation(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (req.method === "GET" && url.pathname === "/api/annotation-screenshot") {
      const requested = url.searchParams.get("path");
      if (!requested) { send(res, 400, { error: "path is required" }); return true; }
      const result = this.pageAnnotations.readScreenshot(requested);
      if (!result) { send(res, 404, { error: "Not found" }); return true; }
      res.writeHead(200, { "content-type": result.contentType, "cache-control": "no-store" });
      res.end(result.buffer);
      return true;
    }
    if (url.pathname === "/api/annotations") {
      const destination = url.searchParams.get("destination") || "";
      if (req.method === "GET") { send(res, 200, this.pageAnnotations.list(destination)); return true; }
      if (req.method === "POST") {
        const data = await body(req);
        if (typeof data.pagePath !== "string" || typeof data.note !== "string" || !data.note.trim()) { send(res, 400, { error: "pagePath and note are required" }); return true; }
        send(res, 201, this.pageAnnotations.create(destination, data));
        return true;
      }
      if (req.method === "PUT") {
        const data = await body(req);
        send(res, 200, this.pageAnnotations.replace(destination, AnnotationRoutes.completeAnnotations(data.annotations)));
        return true;
      }
      return false;
    }
    if (req.method === "PATCH" && url.pathname.startsWith("/api/annotations/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/annotations/".length));
      try {
        const updated = this.pageAnnotations.update(id, await body(req));
        if (!updated) { send(res, 404, { error: "Not found" }); return true; }
        send(res, 200, updated);
      } catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    if (req.method === "DELETE" && url.pathname.startsWith("/api/annotations/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/annotations/".length));
      if (!this.pageAnnotations.remove(id)) { send(res, 404, { error: "Not found" }); return true; }
      send(res, 204, null);
      return true;
    }
    return false;
  }

  private async handleNote(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (url.pathname === "/notes" && req.method === "GET") { send(res, 200, this.notes.list(url.searchParams.get("target") || undefined)); return true; }
    if (url.pathname === "/notes" && req.method === "POST") {
      try { send(res, 201, this.notes.create(await body(req))); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    if (req.method === "PATCH" && url.pathname.startsWith("/notes/")) {
      const id = decodeURIComponent(url.pathname.split("/")[2]);
      try { send(res, 200, this.notes.update(id, await body(req))); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    if (req.method === "DELETE" && url.pathname.startsWith("/notes/")) {
      const id = decodeURIComponent(url.pathname.split("/")[2]);
      try { this.notes.remove(id); send(res, 204, null); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    return false;
  }

  /** A whole destination's annotations, as a PUT sends them: each complete, or the request fails. */
  private static completeAnnotations(value: unknown): Annotation[] {
    if (!Array.isArray(value) || value.some(item => !item || typeof item !== "object" ||
      ["id", "pagePath", "note", "destination", "createdAt"].some(key => typeof item[key] !== "string") ||
      typeof item.done !== "boolean" || !(item.screenshot === null || typeof item.screenshot === "string"))) {
      throw new HttpError(400, "annotations must be a list of complete annotations");
    }
    return value;
  }
}
