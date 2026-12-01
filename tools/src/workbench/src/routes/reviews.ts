import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../server/http.ts";
import type { ReviewsService } from "../services/ReviewsService.ts";
import { renderReviewPrint, printPdf, type PrintKind } from "../services/review-print.ts";

// Review-session endpoints — see ReviewsService.ts's header comment. Every handler catches its
// own service errors (badRequest/notFound both carry a `.status`) rather than relying on a
// shared wrapper, matching annotations.ts's/design.ts's existing per-route try/catch shape.
// `page(path)`: a spec as the Workbench shows it (FileService.getFile), for the printed review.
export async function handleReviewsRoutes(req: IncomingMessage, res: ServerResponse, url: URL, reviews: ReviewsService, page: (file: string) => { title: string; html: string } | null = () => null): Promise<boolean> {
  if (!url.pathname.startsWith("/api/reviews")) return false;

  if (req.method === "GET" && url.pathname === "/api/reviews/commits") { send(res, 200, reviews.commits()); return true; }
  // What one commit changed in one file (the file history's rows): ?path=&commit=.
  if (req.method === "GET" && url.pathname === "/api/reviews/commit-diff") {
    try { send(res, 200, reviews.commitDiff(url.searchParams.get("path") || "", url.searchParams.get("commit") || "")); }
    catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }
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

  // The review printable (kind=findings or full), and as a PDF printed by the machine's browser.
  const printMatch = url.pathname.match(/^\/api\/reviews\/([^/]+)\/(print|pdf)$/);
  if (printMatch && req.method === "GET") {
    const [, rawId, as] = printMatch;
    const kind: PrintKind = url.searchParams.get("kind") === "full" ? "full" : "findings";
    try {
      const review = reviews.get(decodeURIComponent(rawId)) as any;
      if (as === "print") {
        res.statusCode = 200;
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.setHeader("cache-control", "no-store");
        res.end(renderReviewPrint(review, kind, page));
        return true;
      }
      const printUrl = new URL(`http://${req.headers.host}/api/reviews/${rawId}/print`);
      printUrl.searchParams.set("kind", kind);
      // The browser that prints has no project cookie, and the request's own ?folder= was already
      // consumed by project resolution: name the review's project explicitly.
      printUrl.searchParams.set("folder", reviews.projectDir.replace(/\\/g, "/"));
      const pdf = await printPdf(printUrl.toString());
      if (!pdf) { send(res, 501, { error: "No Chrome or Edge on this machine to print a PDF; open the print page and use Save as PDF.", printUrl: printUrl.pathname + printUrl.search }); return true; }
      res.statusCode = 200;
      res.setHeader("content-type", "application/pdf");
      res.setHeader("content-disposition", `attachment; filename="${review.id}-${kind === "full" ? "review" : "findings"}.pdf"`);
      res.end(pdf);
    } catch (e: any) { send(res, e.status || 500, { error: e.message }); }
    return true;
  }

  // The review's findings as Markdown, for Export findings.
  const exportMatch = url.pathname.match(/^\/api\/reviews\/([^/]+)\/export$/);
  if (exportMatch && req.method === "GET") {
    try {
      const text = reviews.exportFindings(decodeURIComponent(exportMatch[1]));
      res.statusCode = 200;
      res.setHeader("content-type", "text/markdown; charset=utf-8");
      res.end(text);
    } catch (e: any) { send(res, e.status || 500, { error: e.message }); }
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
