// Read-only document presentation; review actions remain in the shared review controller.
export function renderReviewDocument(review: any, raw: string): string {
  const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
  const pages = Object.entries(review.pages) as [string, any][];
  const assessed = pages.filter(([, p]) => p?.status && p.status !== "Not reviewed").length;
  const changed = pages.filter(([, p]) => p?.changed).length;
  const findings = pages.filter(([, p]) => p?.note || ["Needs change", "Needs clarification"].includes(p?.status));
  const label = (file: string) => file.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/-/g, " ") || file;
  const link = (file: string) => `<a href="#" data-workbench-file="${esc(file)}" title="${esc(file)}">${esc(label(file))}</a>`;
  return `<section class="review-document">
    <h1>${esc(review.title || review.id)}</h1>
    <p><span class="details-badge">${review.lifecycleStatus === "closed" ? "Closed" : "Active"}</span> ${assessed} / ${pages.length} pages assessed · ${changed} changed</p>
    <button type="button" data-review-document-open="${esc(review.id)}">Open Review</button>
    <dl class="details-facts">
      <dt>Scope</dt><dd>${esc(review.scope.join(", "))}</dd>
      <dt>Created</dt><dd>${esc(review.createdAt)}</dd>
      ${review.closedAt ? `<dt>Closed</dt><dd>${esc(review.closedAt)}</dd>` : ""}
      <dt>Baseline</dt><dd><code>${esc(review.baselineCommit || "Not specified")}</code></dd>
      <dt>Target</dt><dd><code>${esc(review.targetCommit || "Not specified")}</code></dd>
    </dl>
    <h2>Findings</h2>
    ${findings.length ? `<ul>${findings.map(([file, p]) => `<li>${link(file)} — ${esc(p.status)}${p.note ? `<p class="review-document-note">${esc(p.note)}</p>` : ""}</li>`).join("")}</ul>` : "<p>No findings recorded.</p>"}
    <h2>Reviewed files</h2>
    ${pages.length ? `<table><thead><tr><th>File</th><th>Status</th><th>Changed</th><th>Notes</th></tr></thead><tbody>${pages.map(([file, p]) => `<tr><td>${link(file)}</td><td>${esc(p?.status || "Not reviewed")}</td><td>${p?.changed ? "Yes" : "—"}</td><td class="review-document-note">${esc(p?.note)}</td></tr>`).join("")}</tbody></table>` : "<p>No files in scope.</p>"}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}
