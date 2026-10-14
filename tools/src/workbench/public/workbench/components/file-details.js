// Right-panel Details tab — extracted from app.js: per-file metadata from GET /api/file-details
// (type, status, size/dates, tags, "Referenced by"/"Derives from" relationships), plus the
// re-parenting of the persistent #pageReview / #details-page-annotations-section nodes into it.

import { getJson } from "../services/api-client.js";
import { escapeHtml, formatIsoDate as _formatIsoDate } from "../services/dom.js";

let bindWorkbenchFileLinks = () => {};
let renderAnnotationsForPage = () => {};

export function init(deps) {
  ({ bindWorkbenchFileLinks, renderAnnotationsForPage } = deps);
}

// Renders "Derives from" (this file's own outgoing [text](href) links)
// directly into targetNode, which is ALREADY the <ul> living under the
// Details tab's "Relationships" > "Derives from" sub-heading (see
// loadFileDetails) -- no heading/wrapper of its own, just the <li> items,
// since the heading now lives in the caller's markup.
async function _renderFileTrace(path, targetNode) {
  const doc = targetNode || document.getElementById("tracePanel");
  if (!doc) return;
  let data;
  try {
    data = await getJson(`/api/references?path=${encodeURIComponent(path)}`);
  } catch (err) {
    doc.innerHTML = `<li class="details-empty">Trace unavailable: ${escapeHtml(String(err))}</li>`;
    return;
  }
  if (!doc.isConnected) return;
  const derivesFrom = data.derivesFrom || [];
  const html = derivesFrom.length
    ? derivesFrom.map((r) => `<li><a href="#" class="trace-artifact-link" data-workbench-file="${escapeHtml(r.path)}">${escapeHtml(r.title || r.path)}</a></li>`).join("")
    : `<li class="details-empty">No outgoing links to other spec/design files.</li>`;
  if (doc.innerHTML !== html) {
    doc.innerHTML = html;
    bindWorkbenchFileLinks(doc);
  }
  const countEl = document.getElementById("detailsDerivesFromCount");
  if (countEl) countEl.textContent = derivesFrom.length ? String(derivesFrom.length) : "";
}

// Details tab: per-file metadata from GET /api/file-details (see
// WorkbenchIndex.file_details in rendering.py) — type, git status/history,
// size/modified, tags, and referenced-by grouped by concept type. Lazily
// fetched only when the Details tab is actually the active/visible tab
// (same lazy pattern as Trace/Timeline), and re-fetched on file navigation
// via _docTabState.path tracking below.
let _detailsLoadedForPath = null;
let _detailsRendered = null;

function _pluralizeWord(word) {
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + "es";
  return word.endsWith("s") ? word : word + "s";
}

function _detailsCategoryLabel(kind) {
  if (!kind || kind === "other") return "Other";
  return kind
    .split("-")
    .map((w, i, arr) => {
      const capitalized = w.charAt(0).toUpperCase() + w.slice(1);
      return i === arr.length - 1 ? _pluralizeWord(capitalized) : capitalized;
    })
    .join(" ");
}

function _formatEpochSeconds(value) {
  if (!value && value !== 0) return "—";
  try {
    return new Date(value * 1000).toLocaleString();
  } catch (_) {
    return "—";
  }
}

// Holds #pageReview / #details-page-annotations-section OUTSIDE #detailsPanel
// while loadFileDetails() is between renders, so panel.innerHTML = "..."
// (which runs at several points below) never deletes them outright. They
// are real, persistent DOM nodes (their listeners/state must survive every
// file navigation) -- the first render moved them straight into the panel's
// generated slot with no safe parent to fall back to in between, so the
// SECOND render's innerHTML wipe destroyed them along with the rest of the
// old markup, and nothing thereafter could find them to re-append. Rescuing
// them here first, before any wipe, fixes that permanently.
let _detailsPersistentNodesHome = null;
function _rescueDetailsPersistentNodes() {
  if (!_detailsPersistentNodesHome) {
    _detailsPersistentNodesHome = document.createElement("div");
    _detailsPersistentNodesHome.hidden = true;
    document.body.appendChild(_detailsPersistentNodesHome);
  }
  const pageReviewEl = document.getElementById("pageReview");
  const detailsPageAnnotationsEl = document.getElementById("details-page-annotations-section");
  if (pageReviewEl) _detailsPersistentNodesHome.appendChild(pageReviewEl);
  if (detailsPageAnnotationsEl) _detailsPersistentNodesHome.appendChild(detailsPageAnnotationsEl);
}

// Two loadFileDetails() calls CAN overlap (e.g. two navigations in quick
// succession, as happens on a fast back/forward/back): each one rescues
// #pageReview/#details-page-annotations-section, awaits a fetch, then wipes
// and rebuilds panel.innerHTML. Without a generation guard, an OLDER call
// that resumes after a NEWER one has already finished (rescued the nodes,
// rebuilt, re-appended them) would rescue them again out from under the
// newer render, then either race to re-append into a slot the newer call
// already replaced, or simply never finish because its own await lost the
// race -- either way the nodes can end up parked in the hidden holding div
// with nothing left to put them back. A single incrementing token, checked
// after every await, makes a stale call bail out instead of touching the
// DOM at all once a newer call has superseded it.
let _detailsRenderToken = 0;

// A view's own path (an entity's Live data, a use case's run, Roles, Notes, a named view, the App
// view) is not a file: there are no file details to fetch for it.
const VIEW_PATH = /^(entity-data|use-case-run|roles|notes):|^__.+__$|^app$/;

async function loadFileDetails(path, options = {}) {
  const panel = document.getElementById("detailsPanel");
  if (!panel) return;
  if (path && VIEW_PATH.test(path)) path = "";
  if (!options.force && path && path === _detailsLoadedForPath) return;
  const token = ++_detailsRenderToken;
  if (!path) {
    _rescueDetailsPersistentNodes();
    panel.removeAttribute("aria-busy");
    if (token !== _detailsRenderToken) return;
    panel.innerHTML = `<p class="empty-state">Select a file to see its details.</p>`;
    _detailsLoadedForPath = null;
    _detailsRendered = null;
    return;
  }
  // Another file: say at once whose details are coming, and dim the previous file's (styled by
  // [aria-busy]), so the panel never passes off one file's details as another's while the request
  // is in flight. The same file refreshed (a rebuild notification, which arrives for any change in
  // the project) shows nothing of the sort: its details are redrawn only if they changed, so the
  // panel does not blink every time an agent saves a file.
  const switching = path !== _detailsLoadedForPath;
  _detailsLoadedForPath = path;
  panel.querySelector(".details-loading")?.remove();
  if (switching) {
    panel.setAttribute("aria-busy", "true");
    const loading = document.createElement("p");
    loading.className = "details-loading";
    loading.setAttribute("role", "status");
    loading.textContent = `Loading the details of ${path.replace(/^\.\//, "").split("/").pop()}…`;
    panel.prepend(loading);
  }

  let data;
  try {
    data = await getJson(`/api/file-details?path=${encodeURIComponent(path)}`);
  } catch (err) {
    if (token !== _detailsRenderToken) return;
    panel.removeAttribute("aria-busy");
    _detailsLoadedForPath = null;
    _detailsRendered = null;
    _rescueDetailsPersistentNodes();
    panel.innerHTML = `<p class="empty-state">Details unavailable: ${escapeHtml(String(err))}</p>`;
    return;
  }
  if (token !== _detailsRenderToken) return;
  panel.removeAttribute("aria-busy");
  panel.querySelector(".details-loading")?.remove();
  const signature = JSON.stringify([path, data]);
  if (_detailsRendered?.signature === signature && _detailsRendered.node === panel.firstChild) {
    if (/\.(md|markdown)$/i.test(path)) await _renderFileTrace(path, panel.querySelector("#detailsDerivesFrom"));
    return;
  }
  _rescueDetailsPersistentNodes();

  const out = [];
  // No type badge at all when FileService.fileDetails() didn't recognize the file as a specific
  // kind (data.type is null/empty) — that's the normal case for most files, not a broken state
  // worth a red "Untyped" pill (artifactForPath's own ConceptScanner only recognizes entity/
  // use-case today; a domain/capability/business-rule/etc. .md file, or any other document, is
  // real, valid content that simply has no in-app type badge yet, not an error to flag).
  const typeBadge = data.type ? `<span class="details-badge details-badge-type">${escapeHtml(data.type)}</span>` : "";
  out.push(`<div class="details-header">
    ${typeBadge}
    <span class="details-badge details-badge-status details-status-${escapeHtml(data.status || "unknown")}">${data.status === "uncommitted" ? "Uncommitted changes" : "Committed"}</span>
  </div>`);

  out.push(`<dl class="details-facts">
    <dt>Path</dt><dd class="details-path">${escapeHtml(data.path || path)}</dd>
    <dt>Created</dt><dd>${escapeHtml(_formatIsoDate(data.created))}</dd>
    <dt>Modified</dt><dd>${escapeHtml(_formatEpochSeconds(data.modified))}</dd>
    <dt>Size</dt><dd>${data.size != null ? escapeHtml(`${data.size.toLocaleString()} bytes`) : "—"}</dd>
  </dl>`);

  // Review status/notes/prev-next (when a review is active) and this
  // page's annotations go HERE -- right below file info, above
  // Relationships -- per the review-behavior spec. #pageReview and
  // #details-page-annotations-section are real, persistent DOM nodes
  // (defined once in index.html, outside this panel) that get re-parented
  // into this slot below rather than rebuilt, so their listeners/state
  // survive every re-render of the rest of this panel.
  out.push(`<div id="detailsReviewSlot"></div>`);

  // "Referenced by" (incoming links, grouped by concept type) and "Derives
  // from" (this file's own outgoing links, from _renderFileTrace's old
  // standalone section) now live together under one "Relationships"
  // heading as two clearly labeled sub-lists, rather than as two separate
  // top-level sections split apart by the Git block.
  const refGroups = Object.entries(data.referencedBy || {}).sort((a, b) => a[0].localeCompare(b[0]));
  out.push(`<div class="details-section"><h3>Relationships</h3>`);
  out.push(`<h4 class="details-subheading">Referenced by</h4>`);
  if (!refGroups.length) {
    out.push(`<p class="details-empty">No other files reference this page.</p>`);
  } else {
    out.push(`<ul class="details-ref-groups">`);
    for (const [kind, items] of refGroups) {
      out.push(`<li class="details-ref-group">
        <details>
          <summary>${escapeHtml(_detailsCategoryLabel(kind))} <span class="details-ref-count">${items.length}</span></summary>
          <ul class="details-ref-items">
            ${items.map((r) => `<li><a href="#" class="trace-artifact-link" data-workbench-file="${escapeHtml(r.path)}">${escapeHtml(r.title || r.path)}</a></li>`).join("")}
          </ul>
        </details>
      </li>`);
    }
    out.push(`</ul>`);
  }
  out.push(`<h4 class="details-subheading">Derives from</h4>`);
  out.push(`<ul class="details-ref-groups">
    <li class="details-ref-group">
      <details open>
        <summary>Links <span class="details-ref-count" id="detailsDerivesFromCount"></span></summary>
        <ul class="details-ref-items" id="detailsDerivesFrom"><li class="details-empty">Loading…</li></ul>
      </details>
    </li>
  </ul>`);
  out.push(`</div>`);

  const tags = data.tags || [];
  out.push(`<div class="details-section"><h3>Tags</h3>`);
  out.push(tags.length
    ? `<div class="details-tags">${tags.map((t) => `<span class="details-tag">${escapeHtml(t)}</span>`).join("")}</div>`
    : `<p class="details-empty">No tags.</p>`);
  out.push(`</div>`);

  panel.innerHTML = out.join("");
  _detailsRendered = { signature, node: panel.firstChild };
  bindWorkbenchFileLinks(panel);
  const hasTrace = path.toLowerCase().endsWith(".md") || path.toLowerCase().endsWith(".markdown");
  if (hasTrace) _renderFileTrace(path, document.getElementById("detailsDerivesFrom"));

  // Annotations ABOVE Review -- append order below is the
  // resulting DOM/visual order.
  const reviewSlot = document.getElementById("detailsReviewSlot");
  const pageReviewEl = document.getElementById("pageReview");
  const detailsPageAnnotationsEl = document.getElementById("details-page-annotations-section");
  if (reviewSlot) {
    if (detailsPageAnnotationsEl) reviewSlot.appendChild(detailsPageAnnotationsEl);
    if (pageReviewEl) reviewSlot.appendChild(pageReviewEl);
  }
  // The annotations list lives in this panel but is otherwise only redrawn by the <main>
  // mutation observer, which can fire before the selected item's path/details are in place.
  renderAnnotationsForPage();
}

export { loadFileDetails };
