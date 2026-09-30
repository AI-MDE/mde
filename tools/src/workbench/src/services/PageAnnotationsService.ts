// PageAnnotationsService: element-anchored comments on a rendered page (/api/annotations/*,
// screenshots included) — click a spot on a page and leave a note there, distinct from a
// named/targeted annotation on an entity or use case. Extracted from routes.js's inline
// /api/annotations/* handlers. A different concept from Annotations.ts's
// /notes (entity/use-case-targeted requests about knowledge): this is a comment anchored to a
// specific rendered page + element, replaced wholesale per "destination" on save (matching
// annotation-core.mjs's replaceDocument() contract) rather than individual-record PATCH.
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
}

export interface PageAnnotationsServiceContext {
  appConfigDir: string;
  annotationScreenshotsDir: string;
  pageAnnotations: Annotation[];
  savePageAnnotations(): void;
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
    const absolute = path.join(annotationScreenshotsDir, `${id}.${ext}`);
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
    const forDestination = this.context.pageAnnotations.filter((a) => (a.destination || "") === destination);
    return { annotations: forDestination, savedTo: destination, hasMultipleDestinations: false };
  }

  create(destination: string, data: { pagePath?: string; target?: unknown; note?: string; screenshot?: string }) {
    if (!data.pagePath || !data.note?.trim()) throw badRequest("pagePath and note are required");
    const id = crypto.randomUUID();
    const annotation: Annotation = {
      id, pagePath: data.pagePath, target: data.target ?? null, note: data.note.trim(),
      screenshot: this.persistScreenshot(id, data.screenshot), done: false, destination, createdAt: new Date().toISOString(),
    };
    this.context.pageAnnotations.push(annotation);
    this.context.savePageAnnotations();
    return annotation;
  }

  // replaceDocument({schemaVersion, app, annotations, destination}) — the whole document for
  // this destination is swapped for the client's copy (already merged/patched client-side).
  replace(destination: string, incomingAnnotations: Annotation[]) {
    const incoming = (Array.isArray(incomingAnnotations) ? incomingAnnotations : []).map((a) => ({ ...a, destination, screenshot: this.persistScreenshot(a.id, a.screenshot) }));
    this.context.pageAnnotations = [...this.context.pageAnnotations.filter((a) => (a.destination || "") !== destination), ...incoming];
    this.context.savePageAnnotations();
    return { schemaVersion: 1, app: "mde-workbench", annotations: incoming, destination };
  }

  remove(id: string): boolean {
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
