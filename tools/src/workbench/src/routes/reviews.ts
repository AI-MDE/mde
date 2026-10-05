import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { ReviewsService } from "../services/ReviewsService.ts";

// Review-session endpoints — see ReviewsService.ts's header comment. Every handler catches its
// own service errors (badRequest/notFound both carry a `.status`) rather than relying on a
// shared wrapper, matching annotations.ts's/design.ts's existing per-route try/catch shape.
export async function handleReviewsRoutes(req: IncomingMessage, res: ServerResponse, url: URL, reviews: ReviewsService): Promise<boolean> {
  if (!url.pathname.startsWith("/api/reviews")) return false;

  if (req.method === "GET" && url.pathname === "/api/reviews/commits") { send(res, 200, reviews.commits()); return true; }
  if (req.method === "GET" && url.pathname === "/api/reviews/preview") {
    send(res, 200, reviews.preview({ baselineCommit: url.searchParams.get("baseline"), targetCommit: url.searchParams.get("target"), scope: url.searchParams.get("scope") }));
    return true;
  }

  if (url.pathname === "/api/reviews") {
    if (req.method === "GET") { send(res, 200, reviews.list()); return true; }
    if (req.method === "POST") {
      try { send(res, 201, reviews.create(await body(req))); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    return false;
  }

  // /api/reviews/<id>/pages/<path...>/diff and /api/reviews/<id>/pages/<path...> both carry a
  // file path that may itself contain slashes (encoded whole by the client, not per-segment), so
  // match on the literal "/pages/" and "/diff" markers rather than splitting into fixed segments.
  const pagesDiffMatch = url.pathname.match(/^\/api\/reviews\/([^/]+)\/pages\/(.+)\/diff$/);
  if (pagesDiffMatch && req.method === "GET") {
    const [, reviewId, pagePath] = pagesDiffMatch;
    try { send(res, 200, reviews.pageDiff(decodeURIComponent(reviewId), decodeURIComponent(pagePath))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
  const pagesMatch = url.pathname.match(/^\/api\/reviews\/([^/]+)\/pages\/(.+)$/);
  if (pagesMatch && req.method === "PUT") {
    const [, reviewId, pagePath] = pagesMatch;
    try { send(res, 200, reviews.updatePage(decodeURIComponent(reviewId), decodeURIComponent(pagePath), await body(req))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }

  const lifecycleMatch = url.pathname.match(/^\/api\/reviews\/([^/]+)\/(close|reopen)$/);
  if (lifecycleMatch && req.method === "POST") {
    const [, reviewId, action] = lifecycleMatch;
    try { send(res, 200, action === "close" ? reviews.close(decodeURIComponent(reviewId)) : reviews.reopen(decodeURIComponent(reviewId))); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }

  const idMatch = url.pathname.match(/^\/api\/reviews\/([^/]+)$/);
  if (idMatch) {
    const reviewId = decodeURIComponent(idMatch[1]);
    if (req.method === "GET") {
      try { send(res, 200, reviews.get(reviewId)); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    if (req.method === "PUT") {
      try { send(res, 200, reviews.update(reviewId, await body(req))); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
    if (req.method === "DELETE") {
      try { reviews.remove(reviewId); send(res, 204, null); }
      catch (e: any) { send(res, e.status || 500, { error: e.message }); }
      return true;
    }
  }

  return false;
}
