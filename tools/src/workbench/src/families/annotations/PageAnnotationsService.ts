// PageAnnotationsService: element-anchored comments on a rendered page (/api/annotations/*,
// screenshots included) — click a spot on a page and leave a note there, distinct from a
// named/targeted annotation on an entity or use case. Extracted from routes.js's inline
// /api/annotations/* handlers. A different concept from Annotations.ts's
// /notes (entity/use-case-targeted requests about knowledge): this is a comment anchored to a
// specific rendered page + element. One annotation is created, updated (only the fields sent), or
// removed at a time, so two people (or a person and the AI) editing different annotations never
// overwrite each other; replacing a destination's whole document is still accepted.
import fs from "node:fs";
import path from "node:path";

export interface Annotation {
  id: string;
  pagePath: string;
  target: unknown;
  note: string;
  screenshot: string | null;
  done: boolean;
  destination: string;
  createdAt: string;
  /** The agent's answer, written when it marks the annotation done (one sent from the running application comes back to it as a reply). */
  answer?: string;
  /** Where it came from when the running application sent it (its Share component's "Send to the agent"). */
  from?: { application: string; thread: string; entity?: string; recordId?: string; author: string };
}

export interface PageAnnotationsServiceContext {
  appConfigDir: string;
  annotationScreenshotsDir: string;
  pageAnnotations: Annotation[];
  savePageAnnotations(): void;
  /** Reads the file again: the running application appends notes to it (its "Send to the agent"), the agent edits it. */
  reloadPageAnnotations(): void;
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class PageAnnotationsService {
  private readonly context: PageAnnotationsServiceContext;
  constructor(context: PageAnnotationsServiceContext) { this.context = context; }

  // A captured screenshot arrives from the client as a data:image/...;base64,... URL — stored
  // inline at first, but that bloats the annotations file badly (base64 runs ~33% larger than
  // the binary it encodes, and every read/write moves the whole blob). Real fix: write the
  // decoded PNG to <annotationScreenshotsDir>/<id>.<ext> and store just the relative path.
  // An already-path screenshot (unchanged on this save, or from before this fix) passes through
  // untouched — only a fresh data: URL gets written.
  private persistScreenshot(id: string, screenshot: string | null | undefined): string | null {
    if (!screenshot || !screenshot.startsWith("data:")) return screenshot ?? null;
    const match = screenshot.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!match) return screenshot;
    const [, ext, base64] = match;
    const { annotationScreenshotsDir, appConfigDir } = this.context;
    fs.mkdirSync(annotationScreenshotsDir, { recursive: true });
    // The id may come from the client (a replaced document): only safe file-name characters.
    const safeId = String(id || "").replace(/[^A-Za-z0-9_-]/g, "") || crypto.randomUUID();
    const absolute = path.join(annotationScreenshotsDir, `${safeId}.${ext}`);
    fs.writeFileSync(absolute, Buffer.from(base64, "base64"));
    return path.relative(appConfigDir, absolute).split(path.sep).join("/");
  }

  private removeScreenshotFile(screenshot: string | null | undefined) {
    if (!screenshot || screenshot.startsWith("data:")) return;
    const { appConfigDir, annotationScreenshotsDir } = this.context;
    const absolute = path.resolve(appConfigDir, screenshot);
    if (absolute.startsWith(annotationScreenshotsDir + path.sep)) { try { fs.unlinkSync(absolute); } catch { /* already gone */ } }
  }

  list(destination: string) {
    this.context.reloadPageAnnotations();
    const forDestination = this.context.pageAnnotations.filter((a) => (a.destination || "") === destination);
    return { annotations: forDestination, savedTo: destination, hasMultipleDestinations: false };
  }

  create(destination: string, data: { pagePath?: string; target?: unknown; note?: string; screenshot?: string }) {
    if (!data.pagePath || !data.note?.trim()) throw badRequest("pagePath and note are required");
    this.context.reloadPageAnnotations();
    const id = crypto.randomUUID();
    const annotation: Annotation = {
      id, pagePath: data.pagePath, target: data.target ?? null, note: data.note.trim(),
      screenshot: this.persistScreenshot(id, data.screenshot), done: false, destination, createdAt: new Date().toISOString(),
    };
    this.context.pageAnnotations.push(annotation);
    this.context.savePageAnnotations();
    return annotation;
  }

  // Changes one annotation: only the fields given (note, target, screenshot, done). A screenshot
  // replaced or removed takes its old image file with it. Null when there is no such annotation.
  update(id: string, patch: { note?: unknown; target?: unknown; screenshot?: unknown; done?: unknown }): Annotation | null {
    this.context.reloadPageAnnotations();
    const annotation = this.context.pageAnnotations.find((a) => a.id === id);
    if (!annotation) return null;
    if (patch.note !== undefined) {
      if (typeof patch.note !== "string" || !patch.note.trim()) throw badRequest("note must be text");
      annotation.note = patch.note.trim();
    }
    if (patch.target !== undefined) annotation.target = patch.target ?? null;
    if (patch.done !== undefined) {
      if (typeof patch.done !== "boolean") throw badRequest("done must be true or false");
      annotation.done = patch.done;
    }
    if (patch.screenshot !== undefined) {
      if (patch.screenshot !== null && typeof patch.screenshot !== "string") throw badRequest("screenshot must be an image or null");
      const next = this.persistScreenshot(id, patch.screenshot as string | null);
      if (annotation.screenshot && annotation.screenshot !== next) this.removeScreenshotFile(annotation.screenshot);
      annotation.screenshot = next;
    }
    (annotation as Annotation & { updatedAt?: string }).updatedAt = new Date().toISOString();
    this.context.savePageAnnotations();
    return annotation;
  }

  // replaceDocument({schemaVersion, app, annotations, destination}) — the whole document for
  // this destination is swapped for the client's copy (already merged/patched client-side).
  replace(destination: string, incomingAnnotations: Annotation[]) {
    this.context.reloadPageAnnotations();
    const incoming = (Array.isArray(incomingAnnotations) ? incomingAnnotations : []).map((a) => ({ ...a, destination, screenshot: this.persistScreenshot(a.id, a.screenshot) }));
    this.context.pageAnnotations = [...this.context.pageAnnotations.filter((a) => (a.destination || "") !== destination), ...incoming];
    this.context.savePageAnnotations();
    return { schemaVersion: 1, app: "mde-workbench", annotations: incoming, destination };
  }

  remove(id: string): boolean {
    this.context.reloadPageAnnotations();
    const index = this.context.pageAnnotations.findIndex((a) => a.id === id);
    if (index < 0) return false;
    this.removeScreenshotFile(this.context.pageAnnotations[index].screenshot);
    this.context.pageAnnotations.splice(index, 1);
    this.context.savePageAnnotations();
    return true;
  }

  // Serves a saved screenshot PNG by its app-relative path — scoped strictly to
  // annotationScreenshotsDir, not the general appConfigDir/repo boundary, since there's no
  // reason this route should ever serve anything else.
  readScreenshot(requested: string): { buffer: Buffer; contentType: string } | null {
    const { appConfigDir, annotationScreenshotsDir } = this.context;
    const resolved = path.resolve(appConfigDir, requested);
    if (!resolved.startsWith(annotationScreenshotsDir + path.sep) || !fs.existsSync(resolved)) return null;
    return { buffer: fs.readFileSync(resolved), contentType: `image/${path.extname(resolved).slice(1) || "png"}` };
  }
}
