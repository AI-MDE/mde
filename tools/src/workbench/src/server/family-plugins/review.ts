// Review and change management family, server side: review sessions (routes/reviews.ts over
// ReviewsService), the pull-request package (routes/vcs.ts over VcsService), and the Timeline's
// feed (routes/timeline.ts over TimelineService). A review page shows
// a file rendered by the core's FileService.
import type { IncomingMessage, ServerResponse } from "node:http";
import { ReviewsService } from "../../services/ReviewsService.ts";
import { VcsService } from "../../services/VcsService.ts";
import type { FileService } from "../../services/FileService.ts";
import { handleReviewsRoutes } from "../../routes/reviews.ts";
import { handleVcsRoutes } from "../../routes/vcs.ts";
import { TimelineService } from "../../services/TimelineService.ts";
import { handleTimelineRoutes } from "../../routes/timeline.ts";
import { FamilyId } from "../families.ts";
import type { CoreServices, FamilyServerPlugin } from "./server-plugin.ts";

export class ReviewServerPlugin implements FamilyServerPlugin {
  readonly family = FamilyId.Review;
  private readonly reviews: ReviewsService;
  private readonly vcs: VcsService;
  private readonly timeline: TimelineService;
  private readonly fileService: FileService;

  constructor(core: CoreServices) {
    this.reviews = new ReviewsService(core.ctx);
    this.vcs = new VcsService(core.ctx);
    this.timeline = new TimelineService({ appConfigDir: core.ctx.appConfigDir, reviews: () => this.reviews.list().reviews as any });
    this.fileService = core.fileService;
  }

  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (await handleReviewsRoutes(req, res, url, this.reviews, (file) => this.renderedPage(file))) return true;
    if (await handleTimelineRoutes(req, res, url, this.timeline)) return true;
    return handleVcsRoutes(req, res, url, this.vcs);
  }

  // A file as the review page shows it: its title and rendered HTML, or null when it cannot be shown.
  private renderedPage(file: string): { title: string; html: string } | null {
    const shown = this.fileService.getFile(file) as any;
    return shown && !shown.error ? { title: shown.artifactName || shown.title || file, html: shown.html } : null;
  }
}
