// Annotations family, server side, before the model loads: the page-anchored annotation routes
// (routes/annotations.ts over PageAnnotationsService), with no entity and use-case notes. The
// model-aware half, with notes, is the "annotations" runtime plugin in server/plugins.ts. Only
// requests under /api/annotation are offered to the routes, as before.
import type { IncomingMessage, ServerResponse } from "node:http";
import { PageAnnotationsService } from "../../services/PageAnnotationsService.ts";
import { handleAnnotationRoutes } from "../../routes/annotations.ts";
import { FamilyId } from "../families.ts";
import type { CoreServices, FamilyServerPlugin } from "./server-plugin.ts";

export class AnnotationsServerPlugin implements FamilyServerPlugin {
  readonly family = FamilyId.Annotations;
  private readonly annotations: PageAnnotationsService;

  constructor(core: CoreServices) { this.annotations = new PageAnnotationsService(core.ctx); }

  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (!url.pathname.startsWith("/api/annotation")) return false;
    return handleAnnotationRoutes(req, res, url, this.annotations, null);
  }
}
