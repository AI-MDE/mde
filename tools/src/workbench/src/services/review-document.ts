// A review's own page (work/reviews/<id>.json, shown read-only): the end of the review. Its
// purpose and progress, then the feedback listed by answer (what needs change or clarification
// first, each with its note), what is not reviewed yet, and the action that ends it: Mark review
// complete (or Reopen). The buttons are handled by the shared review controller (views/review.js).
import { readingOrder, REVIEW_STATUSES } from "./ReviewsService.ts";

export function renderReviewDocument(review: any, raw: string, exists: (file: string) => boolean = () => true): string {
  const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
  const all = review.pages && typeof review.pages === "object" ? review.pages as Record<string, any> : {};
  // The pages still there, in reading order; a removed page stays listed only when it holds a finding.
  const status = (file: string) => all[file]?.status || "Not reviewed";
  const keep = (file: string) => exists(file) || status(file) !== "Not reviewed" || all[file]?.note;
  const files = readingOrder(Object.keys(all).filter(keep));
  const assessed = files.filter((f) => status(f) !== "Not reviewed").length;
  const complete = review.lifecycleStatus === "closed";
  const label = (file: string) => file.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/-/g, " ") || file;
  const where = (file: string) => file.match(/capabilities\/([^/]+)/)?.[1]?.replace(/-/g, " ") || file.split("/").slice(1, -1).join(" / ");
  const link = (file: string) => exists(file)
    ? `<a href="#" data-workbench-file="${esc(file)}" title="${esc(file)}">${esc(label(file))}</a>`
    : `<span title="${esc(file)}">${esc(label(file))}</span> <span class="review-document-removed">(removed)</span>`;
  const item = (file: string) => `<li>${link(file)} <span class="review-document-where">${esc(where(file))}</span>${all[file]?.note ? `<p class="review-document-note">${esc(all[file].note)}</p>` : ""}</li>`;
  const group = (answer: string) => {
    const list = files.filter((f) => status(f) === answer);
    return list.length ? `<h3 class="review-document-answer" data-answer="${esc(answer)}">${esc(answer)} (${list.length})</h3><ul class="review-document-list">${list.map(item).join("")}</ul>` : "";
  };
  const notReviewed = files.filter((f) => status(f) === "Not reviewed" && exists(f));
  const counts = REVIEW_STATUSES.filter((s) => s !== "Not reviewed").map((s) => `<li><strong>${files.filter((f) => status(f) === s).length}</strong> ${esc(s)}</li>`).join("");
  return `<section class="review-document" data-review-id="${esc(review.id)}">
    <h1>${esc(review.title || review.id)}</h1>
    ${review.purpose ? `<p class="review-document-purpose">${esc(review.purpose)}</p>` : ""}
    <p><span class="details-badge${complete ? " review-document-complete" : ""}">${complete ? "Complete" : "In progress"}</span> ${assessed} of ${files.length} pages assessed${complete && review.closedAt ? ` · completed ${esc(String(review.closedAt).slice(0, 10))}` : ""}</p>
    <ul class="review-document-counts">${counts}<li><strong>${notReviewed.length}</strong> not reviewed</li></ul>
    <div class="review-document-actions">
      ${complete
        ? `<button type="button" data-review-reopen="${esc(review.id)}">Reopen review</button>`
        : `<button type="button" class="review-document-primary" data-review-complete="${esc(review.id)}">Mark review complete</button>${notReviewed.length ? `<span class="review-document-hint">${notReviewed.length} page${notReviewed.length === 1 ? " is" : "s are"} not reviewed yet.</span>` : ""}`}
      <button type="button" data-review-document-open="${esc(review.id)}">${complete ? "Open review" : "Continue reviewing"}</button>
    </div>
    <h2>Feedback</h2>
    ${assessed ? ["Needs change", "Needs clarification", "Looks correct", "Not applicable"].map(group).join("") : "<p>No feedback yet.</p>"}
    ${notReviewed.length ? `<h2>Not reviewed (${notReviewed.length})</h2><ul class="review-document-list">${notReviewed.map(item).join("")}</ul>` : ""}
    <details><summary>Review details</summary>
      <dl class="details-facts">
        <dt>Scope</dt><dd>${esc((review.scope || []).join(", "))}</dd>
        <dt>Created</dt><dd>${esc(review.createdAt)}</dd>
        <dt>Baseline</dt><dd><code>${esc(review.baselineCommit || "Not specified")}</code></dd>
        <dt>Target</dt><dd><code>${esc(review.targetCommit || "Not specified")}</code></dd>
      </dl>
      <pre>${esc(raw)}</pre>
    </details>
  </section>`;
}
