// Work-tree sidebar folders (Reviews / Releases / Git Issues) and their main-panel detail
// views — extracted from app.js alongside review.js (see that file's header comment for the
// history of how these two areas and Annotations got tangled together).
//
// This module imports FROM review.js (editReview/deleteReview/setReviewLifecycleStatus/
// showReviewCreateForm/reviewsApiUrl-equivalent calls, reviewState) but review.js imports
// NOTHING from here — the dependency runs one way. Where review.js previously called straight
// into this area's own functions (_refreshReviewsWorkTree), it now calls an injected
// onReviewsChanged callback instead; the implementation of that callback lives here, passed to
// review.js's init(deps).
import { getJson } from "../services/api-client.js";
import { escapeHtml, formatIsoDate } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";
import {
  reviewState,
  reviewsApiUrl,
  fetchReviewList,
  renderReviewPickerHeader,
  showReviewCreateForm,
  editReview,
  deleteReview,
  setReviewLifecycleStatus,
} from "./review.js";

let hideAppHost = () => {};
let persistCurrentView = () => {};
let syncBrowserHistory = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let bindWorkbenchFileLinks = () => {};
let renderBreadcrumb = () => {};
let setDocTabState = () => {};
let normalizeNavPath = (p) => p;
let loadHome = async () => {};

export function init(deps) {
  ({
    hideAppHost,
    persistCurrentView,
    syncBrowserHistory,
    clearTracePanel,
    loadFileDetails,
    bindWorkbenchFileLinks,
    renderBreadcrumb,
    setDocTabState,
    normalizeNavPath,
    loadHome,
  } = deps);
}

export const workTreeState = {
  reviews: { loaded: false, items: [] },
  releases: { loaded: false, items: [] },
  "git-issues": { loaded: false, items: [], available: true, reason: "" },
};

function _workTreeChildrenEl(kind) {
  const id = kind === "git-issues" ? "gitIssuesNavChildren" : `${kind}NavChildren`;
  return document.getElementById(id);
}

async function _ensureWorkTreeLoaded(kind) {
  const state = workTreeState[kind];
  if (state.loaded) return;
  if (kind === "reviews") {
    await fetchReviewList();
    // .slice() rather than a raw reference — reviewState.list is review.js's own array and gets
    // reassigned wholesale on every fetchReviewList(); aliasing it directly (the original bug)
    // meant this state.items silently went stale the moment review.js fetched again.
    state.items = reviewState.list.slice();
  } else if (kind === "releases") {
    const data = await getJson("/api/releases").catch(() => ({ releases: [] }));
    state.items = data.releases || [];
  } else if (kind === "git-issues") {
    const data = await getJson("/api/github-issues").catch(() => ({ available: false, issues: [] }));
    state.available = data.available;
    state.reason = data.reason || "";
    state.items = data.issues || [];
  }
  state.loaded = true;
}

function _renderWorkTreeChildren(kind) {
  const container = _workTreeChildrenEl(kind);
  if (!container) return;
  const state = workTreeState[kind];

  if (kind === "reviews") {
    container.innerHTML = state.items.length
      ? state.items.map((r) => `
          <div class="file-row">
            <a href="#" class="file-link work-tree-leaf" data-work-tree-leaf="reviews" data-work-tree-id="${escapeHtml(r.id)}">
              <span class="file-link-label">${escapeHtml(r.title || r.id)}</span>
            </a>
          </div>`).join("")
      : `<p class="empty-state">No reviews yet.</p>`;
  } else if (kind === "releases") {
    container.innerHTML = state.items.length
      ? state.items.map((r) => {
          const d = r.detail || {};
          return `
          <div class="file-row">
            <a href="#" class="file-link work-tree-leaf" data-work-tree-leaf="releases" data-work-tree-id="${escapeHtml(d.hash || r.id || "")}">
              <span class="file-link-label">${escapeHtml(r.title || d.shortHash || "")}</span>
            </a>
          </div>`;
        }).join("")
      : `<p class="empty-state">No releases (git tags) yet.</p>`;
  } else if (kind === "git-issues") {
    if (!state.available) {
      container.innerHTML = `<p class="empty-state">${escapeHtml(state.reason || "GitHub issues are not available for this project.")}</p>`;
    } else {
      container.innerHTML = state.items.length
        ? state.items.map((i) => `
            <div class="file-row">
              <a href="#" class="file-link work-tree-leaf" data-work-tree-leaf="git-issues" data-work-tree-id="${escapeHtml(String(i.number))}">
                <span class="file-link-label">#${escapeHtml(String(i.number))} ${escapeHtml(i.title)}</span>
              </a>
            </div>`).join("")
        : `<p class="empty-state">No open issues.</p>`;
    }
  }

  container.querySelectorAll("[data-work-tree-leaf]").forEach((leaf) => {
    leaf.addEventListener("click", (e) => {
      e.preventDefault();
      document.querySelectorAll(".work-tree-leaf.selected").forEach((el) => el.classList.remove("selected"));
      leaf.classList.add("selected");
      openWorkTreeItemDetail(leaf.dataset.workTreeLeaf, leaf.dataset.workTreeId);
    });
  });
}

export async function toggleWorkTreeFolder(kind) {
  const folderEl = document.querySelector(`[data-work-tree="${kind}"]`);
  const children = _workTreeChildrenEl(kind);
  if (!folderEl || !children) return;
  const chevron = folderEl.querySelector(".chevron");
  const isCollapsed = children.style.display === "none";
  if (isCollapsed) {
    await _ensureWorkTreeLoaded(kind);
    _renderWorkTreeChildren(kind);
    children.style.display = "";
    if (chevron) chevron.textContent = "▾";
  } else {
    children.style.display = "none";
    if (chevron) chevron.textContent = "▸";
  }
}

export function initWorkTreeFolders() {
  document.querySelectorAll(".work-tree-folder[data-work-tree]").forEach((folderEl) => {
    folderEl.addEventListener("click", () => toggleWorkTreeFolder(folderEl.dataset.workTree));
  });
}

// Review detail rendered into the main #doc panel: title/scope/progress,
// Edit/Delete/Add New actions (reusing the SAME dialog and delete/list
// machinery as the older right-panel Review UI -- see onReviewsChanged
// for how those stay in sync with this newer view), and each in-scope page
// shown with both its review STATUS and its NOTE, not status alone.
async function _renderReviewDetailInMain(id, doc) {
  document.getElementById("docTitle").textContent = "Review";
  renderBreadcrumb("");
  let detail;
  try {
    detail = await getJson(reviewsApiUrl("/" + encodeURIComponent(id)));
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load review: ${escapeHtml(String(err))}</p>`;
    return;
  }
  const pages = Object.entries(detail.pages || {});
  const done = pages.filter(([, p]) => p && p.status && p.status !== "Not reviewed").length;
  const lifecycleStatus = detail.lifecycleStatus || "active";
  const isClosed = lifecycleStatus === "closed";
  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <div class="changes-header">
          <div>
            <h1>${escapeHtml(detail.title || id)}
              <span class="details-badge details-badge-status review-lifecycle-${isClosed ? "closed" : "active"}">${isClosed ? "Closed" : "Active"}</span>
            </h1>
            <p class="types-view-subtitle">Scope: ${escapeHtml((detail.scope || []).join(", ") || "none")} · ${done} / ${pages.length} pages assessed</p>
            <p class="types-view-subtitle">Created ${escapeHtml(formatIsoDate(detail.createdAt))}${detail.closedAt ? ` · Closed ${escapeHtml(formatIsoDate(detail.closedAt))}` : ""}</p>
          </div>
          <div class="changes-actions">
            <button type="button" class="changes-btn" data-review-detail-edit>Edit</button>
            <button type="button" class="changes-btn" data-review-detail-close-reopen>${isClosed ? "Reopen" : "Close"}</button>
            <button type="button" class="changes-btn" data-review-detail-delete>Delete</button>
            <button type="button" class="changes-btn" data-review-detail-add>Add New Review</button>
          </div>
        </div>
      </header>
      ${pages.length ? `<ul class="release-list">
        ${pages.map(([path, p]) => `
          <li class="release-item">
            <div class="release-item-header">
              <a href="#" class="trace-artifact-link" data-workbench-file="${escapeHtml(path)}">${escapeHtml(path)}</a>
              <span class="current-changes-label">${escapeHtml(p.status || "Not reviewed")}</span>
              ${p.changed ? `<span class="current-changes-committed">changed</span>` : ""}
            </div>
            ${p.note ? `<div class="release-item-meta">${escapeHtml(p.note)}</div>` : ""}
          </li>`).join("")}
      </ul>` : `<p class="empty-state">No pages in scope.</p>`}
    </div>`;
  bindWorkbenchFileLinks(doc);

  doc.querySelector("[data-review-detail-edit]")?.addEventListener("click", () => editReview(id));
  doc.querySelector("[data-review-detail-close-reopen]")?.addEventListener("click", () => setReviewLifecycleStatus(id, !isClosed));
  doc.querySelector("[data-review-detail-delete]")?.addEventListener("click", () => {
    if (confirm(`Delete review "${detail.title || id}"? This cannot be undone.`)) deleteReview(id);
  });
  doc.querySelector("[data-review-detail-add]")?.addEventListener("click", () => showReviewCreateForm());
}

// Renders ONE item's detail into the main #doc panel -- same target as
// loadFile()/loadTypesView()/etc, just for a single review/release/issue
// instead of a file or a full list.
export async function openWorkTreeItemDetail(kind, id) {
  // Reached both from a tree-leaf click (where the containing folder is already expanded and
  // loaded) and from a direct URL/history restore (where it may not be) — ensure the backing
  // data is there either way rather than requiring every caller to remember to load it first.
  await _ensureWorkTreeLoaded(kind);
  hideAppHost();
  setCurrentPath(`__work-item__${kind}__${id}__`);
  persistCurrentView(getCurrentPath());
  syncBrowserHistory(getCurrentPath(), "push");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null });

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading…</p>`;

  if (kind === "reviews") {
    await _renderReviewDetailInMain(id, doc);
  } else if (kind === "releases") {
    document.getElementById("docTitle").textContent = "Release";
    renderBreadcrumb("");
    const state = workTreeState.releases;
    const release = state.items.find((r) => (r.detail || {}).hash === id || r.id === id);
    if (!release) {
      doc.innerHTML = `<p class="empty-state">Release not found.</p>`;
      return;
    }
    const d = release.detail || {};
    doc.innerHTML = `
      <div class="types-view">
        <header class="types-view-header">
          <h1>${escapeHtml(release.title || d.shortHash || "")}</h1>
          <p class="types-view-subtitle">${escapeHtml(d.shortHash || "")} · ${escapeHtml(d.author || "")} · ${escapeHtml(formatIsoDate(release.at))}</p>
        </header>
        ${(d.tags || []).length ? `<p>${d.tags.map((t) => `<span class="timeline-tag-chip">${escapeHtml(t)}</span>`).join(" ")}</p>` : ""}
      </div>`;
  } else if (kind === "git-issues") {
    document.getElementById("docTitle").textContent = "Git Issue";
    renderBreadcrumb("");
    const state = workTreeState["git-issues"];
    const issue = state.items.find((i) => String(i.number) === String(id));
    if (!issue) {
      doc.innerHTML = `<p class="empty-state">Issue not found.</p>`;
      return;
    }
    doc.innerHTML = `
      <div class="types-view">
        <header class="types-view-header">
          <h1>#${escapeHtml(String(issue.number))} ${escapeHtml(issue.title)}</h1>
          <p class="types-view-subtitle"><a href="${escapeHtml(issue.url)}" target="_blank" rel="noopener">${escapeHtml(issue.url)}</a></p>
        </header>
        ${(issue.labels || []).length ? `<p>${issue.labels.map((l) => `<span class="details-tag">${escapeHtml(l)}</span>`).join(" ")}</p>` : ""}
      </div>`;
  }
}

// Keeps the Work-tree sidebar's Reviews list and (if it's the view currently
// open in the main panel) the review-detail page in sync after a
// create/edit/delete — passed to review.js as its onReviewsChanged callback,
// since the review-create dialog and delete action are shared with the older
// right-panel Review UI, which doesn't know about this newer sidebar/main-panel
// view and can't refresh it on its own.
export async function onReviewsChanged(reopenReviewId) {
  workTreeState.reviews.loaded = false;
  await _ensureWorkTreeLoaded("reviews");
  const childrenVisible = _workTreeChildrenEl("reviews")?.style.display !== "none";
  if (childrenVisible) _renderWorkTreeChildren("reviews");
  await fetchReviewList();
  renderReviewPickerHeader();
  const openMatch = /^__work-item__reviews__(.+)__$/.exec(normalizeNavPath(getCurrentPath()));
  if (openMatch) {
    const openId = openMatch[1];
    if (reopenReviewId && openId === reopenReviewId) {
      await openWorkTreeItemDetail("reviews", openId);
    } else if (!workTreeState.reviews.items.some((r) => r.id === openId)) {
      // The review currently open was just deleted -- fall back to Home
      // rather than showing a stale/"not found" detail page.
      await loadHome();
    }
  }
}
