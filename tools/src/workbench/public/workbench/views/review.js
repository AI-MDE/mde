// The Review feature: review list/create/edit dialog, the header review picker, the per-page
// review widget (status/note/prev-next) shown in the Details tab, and inline section-diff
// rendering in the main doc panel. Owns reviewState — extracted from app.js, where this and two
// OTHER areas (Work-tree's Reviews sidebar, and Annotations) had grown tangled together over
// time: Work-tree's _renderReviewDetailInMain called straight into this file's own mutators
// (editReview/deleteReview/setReviewLifecycleStatus/showReviewCreateForm), this file called
// straight back into Work-tree's _refreshReviewsWorkTree, Annotations owned most of this
// feature's own DOM event wiring (nested inside initAnnotations), and annotationPagePath() (an
// Annotations-owned concept) was called directly from several functions here.
//
// The dependency direction is inverted here: this module knows NOTHING about Work-tree or
// Annotations. It exports everything Work-tree/Annotations need to call INTO it, and takes an
// onReviewsChanged() callback (instead of calling Work-tree's _refreshReviewsWorkTree directly)
// so Work-tree can react to review list changes without this module needing to know it exists.
// annotationPagePath/updateTreeReviewIcons/loadFile are injected the same way every other
// extracted module receives its app-shell callbacks.
import { getJson } from "../services/api-client.js";
import { escapeHtml, el } from "../services/dom.js";
import { projectApiUrl } from "../services/api-client.js";

export function reviewsApiUrl(suffix = "") {
  return projectApiUrl("/api/reviews" + suffix);
}

let updateTreeReviewIcons = () => {};
let annotationPagePath = () => "";
let loadFile = () => {};
// Called after any create/edit/delete/lifecycle-status change, so Work-tree's Reviews sidebar
// (a separate module) can refresh itself — replaces the old direct call to
// app.js's _refreshReviewsWorkTree. reopenReviewId matches that function's own parameter: the
// review id to re-open in the main panel if it's the one currently showing there, or null.
let onReviewsChanged = async (_reopenReviewId) => {};

export function init(deps) {
  ({ updateTreeReviewIcons, annotationPagePath, loadFile, onReviewsChanged } = deps);
  // Navigation may prefix project-relative file paths with "./"; review keys do not.
  annotationPagePath = () => String(deps.annotationPagePath() || "").replace(/\\/g, "/").replace(/^\.\//, "");
}

export const reviewState = {
  activeReviewId: null,
  activeReview: null,      // full doc, once loaded: {id, title, scope, pages: {...}}
  detailOpen: false,       // true only once the per-page review widget is showing in Details (see showActiveReview/hideActiveReview)
  list: [],                // summaries from GET /api/reviews
  scopes: [],
  saveChain: Promise.resolve(),
  editingReviewId: null,   // set while the create/edit dialog is open in edit mode
  commits: [],             // [{hash, shortHash, date, label}], newest first, from GET /api/reviews/commits
  commitsLoaded: false,
};

const ACTIVE_REVIEW_KEY = "mde-workbench:active-review-id";

// Tracks which (reviewId, path) pair the page-review diff was last loaded
// for, so re-renders triggered by scroll/resize (not real navigation) don't
// re-fetch and flash the diff panel — see loadPageReviewIntoForm.
let _pageReviewDiffCacheKey = null;

export async function fetchReviewList() {
  try {
    const res = await fetch(reviewsApiUrl());
    const data = await res.json();
    reviewState.list = Array.isArray(data.reviews) ? data.reviews : [];
    reviewState.scopes = Array.isArray(data.scopes) ? data.scopes : [];
  } catch (err) {
    console.warn("[workbench] failed to fetch reviews", err);
    reviewState.list = [];
  }
}

// Fetched once per session (commits don't change while the app is open in
// any way that matters for picking a baseline/target) and reused every time
// the create/edit dialog opens.
async function fetchCommits() {
  if (reviewState.commitsLoaded) return;
  try {
    const res = await fetch(reviewsApiUrl("/commits"));
    const data = await res.json();
    reviewState.commits = Array.isArray(data.commits) ? data.commits : [];
  } catch (err) {
    console.warn("[workbench] failed to fetch commits", err);
    reviewState.commits = [];
  }
  reviewState.commitsLoaded = true;
}

// worktree: the target select also offers the working tree (uncommitted changes and new files),
// its default for a new review.
function commitOptionsHtml(selectedHash, { worktree = false } = {}) {
  const options = [];
  if (worktree) options.push(`<option value="WORKTREE"${!selectedHash || selectedHash === "WORKTREE" ? " selected" : ""}>Working tree (uncommitted changes)</option>`);
  const headSelected = (!selectedHash && !worktree) || selectedHash === "HEAD" ? " selected" : "";
  options.push(`<option value="HEAD"${headSelected}>HEAD (current)</option>`);
  for (const c of reviewState.commits) {
    const isSelected = selectedHash && (selectedHash === c.hash || selectedHash === c.shortHash) ? " selected" : "";
    options.push(
      `<option value="${escapeHtml(c.hash)}"${isSelected}>${escapeHtml(c.shortHash)} — ${escapeHtml(c.date)} — ${escapeHtml(c.label)}</option>`
    );
  }
  // A commit the review already references but that fetchCommits() didn't
  // return (older than the fetch limit, or from a branch not reachable from
  // HEAD) still needs to show as the current selection rather than silently
  // reverting to HEAD.
  if (selectedHash && selectedHash !== "HEAD" && selectedHash !== "WORKTREE" && !reviewState.commits.some((c) => c.hash === selectedHash || c.shortHash === selectedHash)) {
    options.push(`<option value="${escapeHtml(selectedHash)}" selected>${escapeHtml(selectedHash)} (not in recent history)</option>`);
  }
  return options.join("");
}

function populateCommitSelects(baselineHash, targetHash) {
  const baselineSelect = document.getElementById("reviewBaselineCommit");
  const targetSelect = document.getElementById("reviewTargetCommit");
  if (baselineSelect) baselineSelect.innerHTML = commitOptionsHtml(baselineHash);
  if (targetSelect) targetSelect.innerHTML = commitOptionsHtml(targetHash, { worktree: true });
}

async function fetchActiveReview() {
  if (!reviewState.activeReviewId) {
    reviewState.activeReview = null;
    return;
  }
  try {
    const res = await fetch(reviewsApiUrl("/" + encodeURIComponent(reviewState.activeReviewId)));
    if (!res.ok) {
      reviewState.activeReview = null;
      reviewState.activeReviewId = null;
      return;
    }
    reviewState.activeReview = await res.json();
  } catch (err) {
    console.warn("[workbench] failed to fetch active review", err);
    reviewState.activeReview = null;
  }
}

function reviewProgressText(summary) {
  const total = summary.pageCount || 0;
  const done = summary.reviewedCount || 0;
  const changed = summary.changedCount || 0;
  if (!total) return "No pages in scope";
  return changed ? `${done} / ${total} pages assessed · ${changed} changed` : `${done} / ${total} pages assessed`;
}

function renderReviewList() {
  const list = document.getElementById("reviewList");
  if (!list) return;
  list.innerHTML = reviewState.list.length
    ? reviewState.list.map((r) => {
      const isActive = r.id === reviewState.activeReviewId;
      const isClosed = (r.lifecycleStatus || "active") === "closed";
      return `
      <li class="${isActive ? "review-list-item-active" : ""}">
        <button type="button" class="review-list-item" data-review-open="${escapeHtml(r.id)}" aria-current="${isActive}">
          <span class="review-list-title">${escapeHtml(r.title || r.id)}${isActive ? ' <span class="review-active-badge">Active</span>' : ""}${isClosed ? ' <span class="review-closed-badge">Closed</span>' : ""}</span>
          <span class="review-list-meta">Scope: ${escapeHtml((r.scope || []).join(", ") || "none")} · ${escapeHtml(reviewProgressText(r))}</span>
        </button>
        <button type="button" class="review-list-edit" data-review-edit="${escapeHtml(r.id)}" title="Edit this review">Edit</button>
        <button type="button" class="review-list-delete" data-review-delete="${escapeHtml(r.id)}" title="Delete this review">×</button>
      </li>`;
    }).join("")
    : `<li class="review-list-empty">No reviews yet. Start one to begin.</li>`;
}

function renderReviewScopeOptions(selected = []) {
  const container = document.getElementById("reviewScopeOptions");
  if (!container) return;
  const scopes = reviewState.scopes.length ? reviewState.scopes : ["requirements", "architecture", "design", "app"];
  container.innerHTML = scopes.map((s) => `
    <label class="review-scope-option">
      <input type="checkbox" value="${escapeHtml(s)}" data-review-scope-option ${selected.includes(s) ? "checked" : ""}>
      ${escapeHtml(s)}
    </label>`).join("");
}

// The same dialog serves both Create and Edit. Pass an existing review doc
// (or summary) to pre-fill it and switch the submit action to update that
// review instead of creating a new one.
export async function showReviewCreateForm(existing = null) {
  reviewState.editingReviewId = existing ? existing.id : null;
  const titleField = document.getElementById("reviewTitle");
  const dialogTitle = document.getElementById("reviewCreateDialogTitle");
  const submitBtn = document.getElementById("reviewCreateSubmit");

  if (titleField) titleField.value = existing?.title || "";
  if (dialogTitle) dialogTitle.textContent = existing ? "Edit Review" : "Create a Review";
  if (submitBtn) submitBtn.textContent = existing ? "Save" : "Create";
  renderReviewScopeOptions(existing?.scope || []);
  await fetchCommits();
  populateCommitSelects(existing?.baselineCommit, existing?.targetCommit);
  wireReviewPreview();
  updateReviewPreview();

  const dialog = document.getElementById("reviewCreateDialog");
  if (dialog && typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
}

// The form shows what the review would cover before it is created: files modified between the
// chosen baseline and target, and how many of them are in the chosen scope.
let reviewPreviewSeq = 0;
async function updateReviewPreview() {
  const out = document.getElementById("reviewPreview");
  if (!out) return;
  const scope = [...document.querySelectorAll("[data-review-scope-option]:checked")].map((node) => node.value);
  const baseline = document.getElementById("reviewBaselineCommit")?.value || "HEAD";
  const target = document.getElementById("reviewTargetCommit")?.value || "WORKTREE";
  const seq = ++reviewPreviewSeq;
  out.textContent = "Counting modified files…";
  try {
    const res = await fetch(reviewsApiUrl(`/preview?baseline=${encodeURIComponent(baseline)}&target=${encodeURIComponent(target)}&scope=${encodeURIComponent(scope.join(","))}`));
    const p = await res.json();
    if (seq !== reviewPreviewSeq) return; // a later change superseded this count
    const files = (n) => `${n} file${n === 1 ? "" : "s"}`;
    out.textContent = !scope.length
      ? `${files(p.changedCount)} modified. Select a scope to see how many pages the review covers.`
      : `${files(p.changedCount)} modified, ${p.changedInScopeCount} in scope · ${p.pageCount} page${p.pageCount === 1 ? "" : "s"} to review`;
    out.title = (p.changedInScope || []).join("\n");
  } catch {
    if (seq === reviewPreviewSeq) out.textContent = "";
  }
}
function wireReviewPreview() {
  const form = document.getElementById("reviewCreateForm");
  if (!form || form.dataset.previewWired) return;
  form.dataset.previewWired = "1";
  form.addEventListener("change", (event) => {
    if (event.target.closest("#reviewBaselineCommit, #reviewTargetCommit, [data-review-scope-option]")) updateReviewPreview();
  });
}

function hideReviewCreateForm() {
  const dialog = document.getElementById("reviewCreateDialog");
  if (dialog && dialog.open) dialog.close();
  const form = document.getElementById("reviewCreateForm");
  if (form) form.reset();
  reviewState.editingReviewId = null;
}

// Opens the dialog in edit mode for an existing review, fetching its full
// doc first (the list only carries a summary, not the full scope/commits).
export async function editReview(reviewId) {
  try {
    const res = await fetch(reviewsApiUrl("/" + encodeURIComponent(reviewId)));
    if (!res.ok) return;
    const doc = await res.json();
    showReviewCreateForm(doc);
  } catch (err) {
    console.warn("[workbench] failed to load review for editing", err);
  }
}

// Refreshes the active review's data (progress, this-page widget, tree
// icons, list highlight) WITHOUT changing which panel section is visible.
// Title/scope are shown only once, on the review's list item (with its
// "Active" badge) via renderReviewList() -- not repeated here. Per-page
// saving still works whenever a review is active; tree badges specifically
// only render once the user has opened that review's detail
// (reviewState.detailOpen) — see updateTreeReviewIcons.
function refreshActiveReviewData() {
  updateReviewProgress();
  loadPageReviewIntoForm();
  renderReviewList();
  updateTreeReviewIcons();
  renderReviewPickerHeader();
}

function reviewProgressTextFor(r) {
  return r.changedCount
    ? `${r.reviewedCount} / ${r.pageCount} pages assessed · ${r.changedCount} changed`
    : `${r.reviewedCount} / ${r.pageCount} pages assessed`;
}

// Header Review picker: a second entry point onto the SAME active-review
// concept the Work tree's Reviews list and the right-panel Review tab
// already expose (reviewState.activeReviewId/openReview) -- lets a user
// switch which review is active from anywhere, not only from the sidebar.
export function renderReviewPickerHeader() {
  const btn = document.getElementById("reviewPickerBtn");
  const dropdown = document.getElementById("reviewPickerDropdown");
  if (!btn || !dropdown) return;

  const active = reviewState.list.find((r) => r.id === reviewState.activeReviewId);
  btn.classList.toggle("no-active", !active);
  btn.setAttribute("aria-expanded", dropdown.hidden === false ? "true" : "false");

  if (active) {
    const isClosed = (active.lifecycleStatus || "active") === "closed";
    btn.innerHTML = `
      <span class="review-picker-title-row">
        <span class="review-picker-title">${escapeHtml(active.title || active.id)}</span>
        <span class="review-picker-badge${isClosed ? " review-picker-badge-closed" : ""}">${isClosed ? "Closed" : "Active"}</span>
      </span>
      <span class="review-picker-meta">Scope: ${escapeHtml((active.scope || []).join(", ") || "none")} · ${escapeHtml(reviewProgressTextFor(active))}</span>
      <span class="review-picker-chevron">&#9662;</span>`;
  } else {
    btn.innerHTML = `<span class="review-picker-title">Select a review…</span><span class="review-picker-chevron">&#9662;</span>`;
  }

  dropdown.innerHTML = reviewState.list.length
    ? reviewState.list.map((r) => {
        const isClosed = (r.lifecycleStatus || "active") === "closed";
        return `
        <button type="button" class="review-picker-item${r.id === reviewState.activeReviewId ? " active" : ""}" data-review-picker-id="${escapeHtml(r.id)}">
          <div class="review-picker-item-title">${escapeHtml(r.title || r.id)}${r.id === reviewState.activeReviewId ? '<span class="review-picker-badge">Active</span>' : ""}${isClosed ? '<span class="review-picker-badge review-picker-badge-closed">Closed</span>' : ""}</div>
          <div class="review-picker-item-meta">Scope: ${escapeHtml((r.scope || []).join(", ") || "none")} · ${escapeHtml(reviewProgressTextFor(r))}</div>
        </button>`;
      }).join("") + `<button type="button" class="review-picker-clear" id="reviewPickerClear">No active review</button>`
    : `<p class="review-picker-item-meta" style="padding:10px;">No reviews yet.</p>`;

  dropdown.querySelectorAll("[data-review-picker-id]").forEach((node) => {
    node.addEventListener("click", async () => {
      dropdown.hidden = true;
      await openReview(node.dataset.reviewPickerId);
    });
  });
  document.getElementById("reviewPickerClear")?.addEventListener("click", () => {
    dropdown.hidden = true;
    reviewState.activeReviewId = null;
    reviewState.activeReview = null;
    try { localStorage.removeItem(ACTIVE_REVIEW_KEY); } catch (_) {}
    hideActiveReview();
    renderReviewPickerHeader();
  });
}

export function initReviewPickerHeader() {
  const btn = document.getElementById("reviewPickerBtn");
  const dropdown = document.getElementById("reviewPickerDropdown");
  if (!btn || !dropdown) return;
  btn.addEventListener("click", async () => {
    if (dropdown.hidden) {
      // Lazily ensure the list is loaded even if the right-panel Review UI
      // was never opened this session.
      if (!reviewState.list.length) await fetchReviewList();
      renderReviewPickerHeader();
    }
    dropdown.hidden = !dropdown.hidden;
    btn.setAttribute("aria-expanded", dropdown.hidden ? "false" : "true");
  });
  document.addEventListener("click", (e) => {
    // e.target.closest(...) is unsafe here: the button's own click handler
    // (above) can rebuild btn's/dropdown's innerHTML in the SAME event's
    // synchronous phase (opening the dropdown for the first time), which
    // detaches the original e.target from the document before this bubbled
    // listener runs -- .closest() on a detached node returns null, making
    // every open-click also immediately look like an "outside click" and
    // instantly re-close it. e.composedPath() is captured at dispatch time
    // and stays correct regardless of later DOM mutation.
    const path = typeof e.composedPath === "function" ? e.composedPath() : [];
    const clickedInside = path.some((node) => node instanceof Element && node.classList?.contains("review-picker-wrap"));
    if (!dropdown.hidden && !clickedInside) {
      dropdown.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
  });
}

// Reveals the per-page review widget (status/note/prev-next, progress) in
// the Details tab -- called whenever a review becomes active (selected via
// the header picker, or restored from localStorage on load). Details tab
// gating (item 4 vs 5 in the review-behavior spec: with/without an active
// review) lives here rather than in loadFileDetails, since the widget's
// visibility only depends on reviewState, not on which file is open.
export function showActiveReview() {
  document.getElementById("pageReview")?.removeAttribute("hidden");
  reviewState.detailOpen = true;
  refreshActiveReviewData();
}

export function hideActiveReview() {
  document.getElementById("pageReview")?.setAttribute("hidden", "");
  reviewState.detailOpen = false;
  updateTreeReviewIcons();
  updatePageReviewNav();
}

function updateReviewProgress() {
  const progressEl = document.getElementById("reviewProgress");
  if (!progressEl || !reviewState.activeReview) return;
  const pages = reviewState.activeReview.pages || {};
  const entries = Object.values(pages);
  const done = entries.filter((p) => p && p.status && p.status !== "Not reviewed").length;
  const changed = entries.filter((p) => p && p.changed).length;
  progressEl.textContent = entries.length
    ? (changed ? `${done} / ${entries.length} pages assessed · ${changed} changed` : `${done} / ${entries.length} pages assessed`)
    : "No pages in scope";
}

export function loadPageReviewIntoForm() {
  const statusSelect = document.getElementById("pageReviewStatus");
  const noteField = document.getElementById("pageReviewNote");
  if (!statusSelect || !noteField || !reviewState.activeReview) return;
  const pages = reviewState.activeReview.pages || {};
  const entry = pages[annotationPagePath()];
  statusSelect.value = REVIEW_STATUSES.includes(entry?.status) ? entry.status : "Not reviewed";
  noteField.value = entry?.note || "";
  // This is called on every annotations re-render — including scroll/resize,
  // via scheduleAnnotationsRender's MutationObserver — not just real
  // navigation. Re-fetching (and flashing "Loading changes…") on every one
  // of those was the actual cause of the diff panel flickering; only
  // reload when the review or page has genuinely changed.
  const cacheKey = `${reviewState.activeReviewId || ""}::${annotationPagePath()}`;
  if (cacheKey !== _pageReviewDiffCacheKey) {
    _pageReviewDiffCacheKey = cacheKey;
    loadPageReviewDiff();
  }
  updatePageReviewNav();
}

export const REVIEW_STATUSES = ["Not reviewed", "Looks correct", "Needs change", "Needs clarification", "Not applicable"];

// Prev/Next stepping through the active review's own page set, with a
// counter ("2 / 15") — lets a reviewer walk every concept in scope without
// going back to the tree for each one. Order is alphabetical by path (the
// same stable order the tree itself uses); when "Show only modified" is
// checked, stepping skips straight to the next/previous CHANGED page, so
// navigation stays consistent with what the tree is currently showing.
function reviewPageOrder() {
  const pages = reviewState.activeReview?.pages || {};
  const onlyModified = document.getElementById("reviewOnlyModified")?.checked;
  return Object.keys(pages)
    .filter((path) => !onlyModified || pages[path]?.changed)
    .sort((a, b) => a.localeCompare(b));
}

export function updatePageReviewNav() {
  const counterEl = document.getElementById("pageReviewCounter");
  const prevBtn = document.getElementById("pageReviewPrev");
  const nextBtn = document.getElementById("pageReviewNext");
  if (!counterEl || !prevBtn || !nextBtn) return;
  if (!reviewState.detailOpen || !reviewState.activeReview) {
    counterEl.textContent = "";
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    return;
  }
  const order = reviewPageOrder();
  const index = order.indexOf(annotationPagePath());
  if (!order.length) {
    counterEl.textContent = "0 / 0";
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    return;
  }
  counterEl.textContent = index >= 0 ? `${index + 1} / ${order.length}` : `0 / ${order.length}`;
  prevBtn.disabled = index <= 0;
  nextBtn.disabled = index >= order.length - 1;
}

export function goToReviewPage(delta) {
  const order = reviewPageOrder();
  if (!order.length) return;
  const index = order.indexOf(annotationPagePath());
  const nextIndex = index < 0 ? 0 : index + delta;
  if (nextIndex < 0 || nextIndex >= order.length) return;
  loadFile(order[nextIndex]);
}

// "Changes in this page": the current page's diff between the active
// review's baseline and target commits — shown alongside the status/note
// widget so a reviewer can see what actually changed without leaving the
// Workbench. _pageReviewDiffToken guards against a slow fetch for a page
// the user has since navigated away from landing after a newer one.
let _pageReviewDiffToken = 0;

// Renders one section's word-level diff (equal/del/ins spans) as inline
// HTML — <del> for removed text, <ins> for added text, plain text for
// unchanged spans. Sections with status "added"/"removed" (whole section is
// new or gone, no word diff computed server-side) get a short status line
// instead of inline markup.
function _renderSectionDiffHtml(section) {
  const levelClass = `doc-section-diff-level-${section.level || 0}`;
  const headingText = section.heading || "(untitled section)";
  if (section.status === "added") {
    return `<div class="doc-section-diff ${levelClass} doc-section-diff-added">
      <div class="doc-section-diff-heading">${escapeHtml(headingText)}</div>
      <p class="doc-section-diff-status">New section</p>
    </div>`;
  }
  if (section.status === "removed") {
    return `<div class="doc-section-diff ${levelClass} doc-section-diff-removed">
      <div class="doc-section-diff-heading">${escapeHtml(headingText)}</div>
      <p class="doc-section-diff-status">Section removed</p>
    </div>`;
  }
  const spans = (section.diff || []).map((part) => {
    if (part.type === "del") return `<del>${escapeHtml(part.text)}</del>`;
    if (part.type === "ins") return `<ins>${escapeHtml(part.text)}</ins>`;
    return escapeHtml(part.text);
  }).join("");
  return `<div class="doc-section-diff ${levelClass}">
    <div class="doc-section-diff-heading">${escapeHtml(headingText)}</div>
    <p class="doc-section-diff-text">${spans}</p>
  </div>`;
}

function _renderSectionDiffsHtml(sections) {
  return (sections || []).map(_renderSectionDiffHtml).join("");
}

// Removes any previously-inserted inline diff banner from the main doc
// pane — called before inserting a fresh one (or when there's nothing to
// show) so navigating away/re-fetching never leaves a stale banner behind.
function _clearInlineReviewDiff() {
  document.getElementById("docReviewDiffBanner")?.remove();
}

// The collapse toggle lives INSIDE the banner's own title bar (not a
// separate doc-toolbar icon disconnected from what it controls) — clicking
// it toggles .is-collapsed on the banner itself.
function _insertInlineReviewDiff(sections) {
  _clearInlineReviewDiff();
  const doc = document.getElementById("doc");
  if (!doc || !sections || !sections.length) return;
  const banner = el("section", { id: "docReviewDiffBanner", class: "doc-review-diff-banner" });
  banner.innerHTML = `
    <div class="doc-review-diff-banner-title">
      <span>Changes in this page, by section (review baseline → target)</span>
      <button type="button" id="docReviewDiffToggle" class="doc-review-diff-collapse-btn" title="Collapse/expand changes" aria-label="Collapse/expand changes">▾</button>
    </div>
    <div class="doc-review-diff-banner-body">${_renderSectionDiffsHtml(sections)}</div>`;
  doc.prepend(banner);
  document.getElementById("docReviewDiffToggle")?.addEventListener("click", () => {
    banner.classList.toggle("is-collapsed");
  });
}

async function loadPageReviewDiff() {
  const details = document.getElementById("pageReviewDiff");
  const body = document.getElementById("pageReviewDiffBody");
  const path = annotationPagePath();
  if (!details || !body || !reviewState.activeReviewId || !path) {
    // No path happens whenever a review is made active while no file is
    // open (e.g. from the header picker while on Home/Quick Start) --
    // there's simply no page to diff yet, not an error.
    _clearInlineReviewDiff();
    return;
  }
  const token = ++_pageReviewDiffToken;
  body.innerHTML = `<p class="page-review-diff-loading">Loading changes…</p>`;

  let data;
  try {
    data = await getJson(
      reviewsApiUrl(`/${encodeURIComponent(reviewState.activeReviewId)}/pages/${encodeURIComponent(path)}/diff`)
    );
  } catch (err) {
    if (token !== _pageReviewDiffToken) return;
    body.innerHTML = `<p class="page-review-diff-empty">Could not load changes: ${escapeHtml(String(err))}</p>`;
    _clearInlineReviewDiff();
    return;
  }
  if (token !== _pageReviewDiffToken) return;

  if (!data.available) {
    body.innerHTML = `<p class="page-review-diff-empty">${escapeHtml(data.reason || "Diff unavailable.")}</p>`;
    _clearInlineReviewDiff();
    return;
  }
  if (data.unchanged) {
    body.innerHTML = `<p class="page-review-diff-empty">No changes to this page between baseline and target.</p>`;
    _clearInlineReviewDiff();
    return;
  }

  body.innerHTML = _renderSectionDiffsHtml(data.sections);
  _insertInlineReviewDiff(data.sections);
}

// Serialize saves: a status "change" and a note "blur" can fire in quick
// succession, and without this chain a save started before the previous
// one's response lands could overwrite it with stale in-memory state.
export function savePageReview() {
  reviewState.saveChain = reviewState.saveChain.then(() => savePageReviewNow());
  return reviewState.saveChain;
}

async function savePageReviewNow() {
  const statusSelect = document.getElementById("pageReviewStatus");
  const noteField = document.getElementById("pageReviewNote");
  if (!statusSelect || !noteField || !reviewState.activeReviewId) return;
  const pagePath = annotationPagePath();
  try {
    const res = await fetch(
      reviewsApiUrl(`/${encodeURIComponent(reviewState.activeReviewId)}/pages/${encodeURIComponent(pagePath)}`),
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: statusSelect.value, note: noteField.value }),
      }
    );
    reviewState.activeReview = await res.json();
    updateReviewProgress();
    updateTreeReviewIcons();
  } catch (err) {
    console.warn("[workbench] failed to save page review", err);
  }
}

// Submit handler for the shared create/edit dialog: POSTs a new review, or
// PUTs an update to reviewState.editingReviewId when the dialog was opened
// via editReview().
async function submitReviewForm() {
  const title = document.getElementById("reviewTitle")?.value.trim();
  const scope = [...document.querySelectorAll("[data-review-scope-option]:checked")].map((node) => node.value);
  const baselineCommit = document.getElementById("reviewBaselineCommit")?.value.trim() || "HEAD";
  const targetCommit = document.getElementById("reviewTargetCommit")?.value.trim() || "WORKTREE";
  if (!scope.length) {
    alert("Select at least one scope.");
    return;
  }
  const baselineOpt = reviewState.commits.find((c) => c.hash === baselineCommit || c.shortHash === baselineCommit);
  const targetOpt = reviewState.commits.find((c) => c.hash === targetCommit || c.shortHash === targetCommit);
  if (baselineOpt && targetOpt && baselineOpt.date > targetOpt.date) {
    alert("Target commit must be the same as or after the baseline commit.");
    return;
  }
  const editingId = reviewState.editingReviewId;
  try {
    const res = await fetch(
      editingId ? reviewsApiUrl("/" + encodeURIComponent(editingId)) : reviewsApiUrl(),
      {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, scope, baselineCommit, targetCommit }),
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || `Failed to ${editingId ? "update" : "create"} review.`);
      return;
    }
    const doc = await res.json();
    if (!editingId) {
      // A newly created review becomes active automatically; editing an
      // existing one does not change which review is active.
      reviewState.activeReviewId = doc.id;
      reviewState.activeReview = doc;
      try { localStorage.setItem(ACTIVE_REVIEW_KEY, doc.id); } catch (_) {}
    } else if (reviewState.activeReviewId === doc.id) {
      reviewState.activeReview = doc;
    }
    await fetchReviewList();
    hideReviewCreateForm();
    // A newly created review becomes active immediately -- show its
    // per-page widget in Details (tree icons, per-page saving all work
    // regardless, but the widget itself should reflect reality). Editing
    // an existing review doesn't change which one is active, so only
    // show/refresh, never hide, here.
    if (reviewState.activeReviewId) {
      showActiveReview();
    } else {
      refreshActiveReviewData();
    }
    await onReviewsChanged(editingId ? doc.id : null);
  } catch (err) {
    console.warn(`[workbench] failed to ${editingId ? "update" : "create"} review`, err);
  }
}

export async function openReview(reviewId) {
  reviewState.activeReviewId = reviewId;
  try { localStorage.setItem(ACTIVE_REVIEW_KEY, reviewId); } catch (_) {}
  await fetchActiveReview();
  if (reviewState.activeReview) {
    showActiveReview();
    updateTreeReviewIcons();
  } else {
    reviewState.activeReviewId = null;
    hideActiveReview();
    renderReviewList();
  }
}

export async function deleteReview(reviewId) {
  try {
    await fetch(reviewsApiUrl("/" + encodeURIComponent(reviewId)), { method: "DELETE" });
    if (reviewState.activeReviewId === reviewId) {
      reviewState.activeReviewId = null;
      reviewState.activeReview = null;
      try { localStorage.removeItem(ACTIVE_REVIEW_KEY); } catch (_) {}
      hideActiveReview();
    }
    await fetchReviewList();
    renderReviewList();
    updateTreeReviewIcons();
    await onReviewsChanged(null);
  } catch (err) {
    console.warn("[workbench] failed to delete review", err);
  }
}

// Closes or reopens a review (lifecycle status only -- never touches
// per-page status/note data, see routes/reviews.py's close/reopen
// endpoints) and refreshes wherever it's currently shown.
export async function setReviewLifecycleStatus(reviewId, close) {
  try {
    await fetch(reviewsApiUrl(`/${encodeURIComponent(reviewId)}/${close ? "close" : "reopen"}`), { method: "POST" });
    await onReviewsChanged(reviewId);
  } catch (err) {
    console.warn(`[workbench] failed to ${close ? "close" : "reopen"} review`, err);
  }
}

// Restores the active review from localStorage on startup — called once by app.js's init().
export async function restoreActiveReviewFromStorage() {
  try {
    reviewState.activeReviewId = localStorage.getItem(ACTIVE_REVIEW_KEY) || null;
  } catch (_) { /* ignore */ }
  if (reviewState.activeReviewId) {
    await fetchActiveReview();
    if (reviewState.activeReview) {
      showActiveReview();
    } else {
      reviewState.activeReviewId = null;
    }
    updateTreeReviewIcons();
  }
  await fetchReviewList();
  renderReviewPickerHeader();
}

// The DOM event wiring for this feature's own controls (per-page status/note, prev/next, the
// create/edit dialog, the reviews list) — previously nested inside app.js's initAnnotations(),
// even though none of it is annotation-specific; called separately now.
export function initReviewWidgets() {
  document.getElementById("doc")?.addEventListener("click", (event) => {
    const openButton = event.target.closest("[data-review-document-open]");
    if (openButton) {
      openReview(openButton.dataset.reviewDocumentOpen);
      return;
    }
    if (!event.target.closest('a[href="#new-review"]')) return;
    event.preventDefault();
    event.stopPropagation();
    showReviewCreateForm();
  }, true);
  document.getElementById("pageReviewStatus")?.addEventListener("change", savePageReview);
  document.getElementById("pageReviewNote")?.addEventListener("blur", savePageReview);
  document.getElementById("reviewOnlyModified")?.addEventListener("change", () => {
    updateTreeReviewIcons();
    updatePageReviewNav();
    const order = reviewPageOrder();
    if (order.length && !order.includes(annotationPagePath())) loadFile(order[0]);
  });
  document.getElementById("pageReviewPrev")?.addEventListener("click", () => goToReviewPage(-1));
  document.getElementById("pageReviewNext")?.addEventListener("click", () => goToReviewPage(1));
  document.getElementById("reviewStartNew")?.addEventListener("click", () => showReviewCreateForm());
  document.getElementById("reviewCreateCancel")?.addEventListener("click", hideReviewCreateForm);
  document.getElementById("reviewCreateSubmit")?.addEventListener("click", submitReviewForm);
  document.getElementById("reviewList")?.addEventListener("click", (event) => {
    const editBtn = event.target.closest?.("[data-review-edit]");
    if (editBtn) {
      editReview(editBtn.dataset.reviewEdit);
      return;
    }
    const openBtn = event.target.closest?.("[data-review-open]");
    if (openBtn) {
      openReview(openBtn.dataset.reviewOpen);
      return;
    }
    const deleteBtn = event.target.closest?.("[data-review-delete]");
    if (deleteBtn) {
      if (confirm("Delete this review? This cannot be undone.")) deleteReview(deleteBtn.dataset.reviewDelete);
    }
  });
}
