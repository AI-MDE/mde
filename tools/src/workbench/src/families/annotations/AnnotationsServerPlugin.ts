import type { IncomingMessage, ServerResponse } from "node:http";
import { FamilyId } from "../../server/families.ts";
import type { CoreServices, FamilyServerPlugin } from "../../server/family-plugins/server-plugin.ts";
import type { ServerExtensions } from "../../core/server/extensions/ServerExtensions.ts";
import { AnnotationFiles } from "./AnnotationFiles.ts";
import { JsonLinesStore } from "./JsonLinesStore.ts";
import { PageAnnotationsService, type Annotation } from "./PageAnnotationsService.ts";
import { NotesService, type Note } from "./NotesService.ts";
import { AnnotationRoutes } from "./AnnotationRoutes.ts";

/**
 * The annotations component, server side: page-anchored annotations with their screenshots, and
 * notes on a named target. It owns its files (AnnotationFiles) and its records (JsonLinesStore);
 * it reads only the project folder and its configured paths from the core, and plugs in through
 * the core's extension points: its routes, and the files the live reload must not announce.
 * Notes no longer wait for the model to load, as they did as a runtime plugin.
 */
export class AnnotationsServerPlugin implements FamilyServerPlugin {
  readonly family = FamilyId.Annotations;
  private readonly files: AnnotationFiles;
  private readonly routes: AnnotationRoutes;

  constructor(core: CoreServices) {
    this.files = new AnnotationFiles(core.ctx);
    const pageStore = new JsonLinesStore<Annotation>(this.files.pageAnnotationsFile);
    const pageAnnotations = new PageAnnotationsService({
      appConfigDir: core.ctx.appConfigDir,
      annotationScreenshotsDir: this.files.screenshotsDir,
      pageAnnotations: pageStore.load(),
      savePageAnnotations() { pageStore.save(this.pageAnnotations); },
      reloadPageAnnotations() { this.pageAnnotations = pageStore.load(); },
    });
    const notes = new NotesService(new JsonLinesStore<Note>(this.files.notesFile));
    this.routes = new AnnotationRoutes(pageAnnotations, notes);
  }

  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    return this.routes.handle(req, res, url);
  }

  contribute(extensions: ServerExtensions): void {
    for (const file of this.files.written()) extensions.watchExclusions.register(this.family, file);
  }
}
