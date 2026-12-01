// The Timeline's routes (services/TimelineService.ts). Part of the review and change management
// family (families.json), dispatched by its server plugin (family-plugins/review.ts).
//   GET /api/timeline               the feed
//   GET /api/timeline/commit?hash=  one commit and the project's files it changed ("uncommitted":
//                                   the working tree's changes)
import type { IncomingMessage, ServerResponse } from "node:http";
import { send } from "../server/http.ts";
import type { TimelineService } from "../services/TimelineService.ts";

export async function handleTimelineRoutes(req: IncomingMessage, res: ServerResponse, url: URL, timeline: TimelineService): Promise<boolean> {
  if (url.pathname !== "/api/timeline" && url.pathname !== "/api/timeline/commit") return false;
  if (req.method !== "GET") { send(res, 405, { error: "GET" }); return true; }
  try {
    if (url.pathname === "/api/timeline") send(res, 200, timeline.entries());
    else send(res, 200, timeline.commit(url.searchParams.get("hash") || ""));
  } catch (error) {
    send(res, (error as { status?: number }).status || 500, { error: (error as Error).message });
  }
  return true;
}
