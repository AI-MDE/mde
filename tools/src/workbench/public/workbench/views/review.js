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
import { restoreStoredTheme } from "../components/theme.js";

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
  // The form follows navigation by itself (services/router.js announces each page), so it works
  // with the annotations family off. Annotations also reloads it when the live app's route changes,
  // which is no navigation. After the navigating code has run, not in the middle of it.
  window.addEventListener("workbench:navigate", () => {
    if (reviewState.activeReview) queueMicrotask(loadPageReviewIntoForm);
  });
  // The header bar names the page by its title, which is set only once the page has come
  // (views/doc-viewer.js): drawn on navigation alone, it kept the previous page's title.
  window.addEventListener("workbench:page-shown", () => {
    if (reviewState.activeReview) renderReviewChrome();
  });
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
// Whether a review page shows what changed since the review's baseline: off unless the viewer asks
// (the review menu's "Show changes since baseline"), remembered in this browser.
const SHOW_CHANGES_KEY = "mde-workbench:review-show-changes";
function showChanges() { try { return localStorage.getItem(SHOW_CHANGES_KEY) === "1"; } catch (_) { return false; } }
function setShowChanges(on) { try { localStorage.setItem(SHOW_CHANGES_KEY, on ? "1" : "0"); } catch (_) {} }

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
  const purposeField = document.getElementById("reviewPurpose");
  if (purposeField) purposeField.value = existing?.purpose || "";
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
  renderReviewChrome();
}

// Where the reviewer is and how far they are, counted once, over the pages being walked (the
// review's reading order, only the changed ones under "Show only modified"): the header bar and the
// right panel both show these, so they cannot disagree. `position` is 0 on a page outside the walk.
function reviewProgress() {
  const review = reviewState.activeReview;
  const order = review ? reviewPageOrder() : [];
  const pages = order.map((p) => review.pages[p]);
  return {
    total: order.length,
    position: order.indexOf(annotationPagePath()) + 1,
    done: pages.filter((p) => p?.status && p.status !== "Not reviewed").length,
    changed: pages.filter((p) => p?.changed).length,
  };
}

// The right panel's line: the page, then the progress, in the header bar's words.
function updateReviewProgress() {
  const progressEl = document.getElementById("reviewProgress");
  if (!progressEl || !reviewState.activeReview) return;
  const { total, position, done, changed } = reviewProgress();
  const text = !total ? "No pages in scope"
    : [position ? `Page ${position} of ${total}` : "Not part of this review", `${done} of ${total} assessed`, changed ? `${changed} changed` : ""].filter(Boolean).join(" · ");
  if (progressEl.textContent !== text) progressEl.textContent = text;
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
  renderReviewChrome();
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
  // The server's reading order: top down, domain to entities (ReviewsService readingOrder).
  const order = Array.isArray(reviewState.activeReview?.order) ? reviewState.activeReview.order : Object.keys(pages).sort((a, b) => a.localeCompare(b));
  return order.filter((path) => pages[path] && (!onlyModified || pages[path]?.changed));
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
  const spans = (section.diff || []).map((part, index, parts) => {
    if (part.type === "del") return `<del>${escapeHtml(part.text)}</del>`;
    if (part.type === "ins") return `<ins>${escapeHtml(part.text)}</ins>`;
    return _unchangedContext(part.text, index > 0, index < parts.length - 1);
  }).join("");
  return `<div class="doc-section-diff ${levelClass}">
    <div class="doc-section-diff-heading">${escapeHtml(headingText)}</div>
    <p class="doc-section-diff-text">${spans}</p>
  </div>`;
}

// Unchanged text between changes, kept short: a long stretch shows only CONTEXT characters next
// to the change before it and the change after it, with "…" for what is left out (a small edit
// to a long section would otherwise print the whole section).
const CONTEXT = 160;
function _unchangedContext(text, changeBefore, changeAfter) {
  if (text.length <= CONTEXT * 2 + 40) return escapeHtml(text);
  const before = changeBefore ? text.slice(0, CONTEXT) : "";
  const after = changeAfter ? text.slice(-CONTEXT) : "";
  return `${escapeHtml(before)}<span class="doc-section-diff-gap" title="${text.length - before.length - after.length} unchanged characters left out"> … </span>${escapeHtml(after)}`;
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
  const anchor = doc.querySelector(":scope > .review-takeaway") || doc.querySelector(":scope > .review-bar");
  if (anchor) anchor.after(banner); else doc.prepend(banner);
  document.getElementById("docReviewDiffToggle")?.addEventListener("click", () => {
    banner.classList.toggle("is-collapsed");
  });
}

// What one commit changed in the open page (the rows of the file's Git history, in the Details tab): the same
// banner, titled by the commit, with a close button. A commit that added or removed the file, or
// left it as it was, says so in the banner.
export async function showCommitDiff(path, commit) {
  const page = String(path || "").replace(/\\/g, "/").replace(/^\.\//, "");
  const token = ++_pageReviewDiffToken;
  let data;
  try {
    data = await getJson(reviewsApiUrl(`/commit-diff?path=${encodeURIComponent(page)}&commit=${encodeURIComponent(commit)}`));
  } catch (err) {
    data = { available: false, reason: String(err?.message || err) };
  }
  if (token !== _pageReviewDiffToken) return;
  _clearInlineReviewDiff();
  const doc = document.getElementById("doc");
  if (!doc) return;
  const note = !data.available ? (data.reason || "No changes to show.")
    : data.added ? "This commit added the file."
    : data.removed ? "This commit removed the file."
    : data.unchanged ? "This commit did not change the page's text." : "";
  const banner = el("section", { id: "docReviewDiffBanner", class: "doc-review-diff-banner doc-commit-diff-banner" });
  banner.innerHTML = `
    <div class="doc-review-diff-banner-title">
      <span>Changes in commit <code>${escapeHtml(data.commit || commit)}</code>${data.subject ? `: ${escapeHtml(data.subject)}` : ""}</span>
      <button type="button" class="doc-review-diff-collapse-btn" data-diff-toggle title="Collapse/expand changes" aria-label="Collapse/expand changes">▾</button>
      <button type="button" class="doc-review-diff-collapse-btn" data-diff-close title="Close" aria-label="Close the changes">✕</button>
    </div>
    <div class="doc-review-diff-banner-body">${note ? `<p class="doc-section-diff-status">${escapeHtml(note)}</p>` : _renderSectionDiffsHtml(data.sections)}</div>`;
  doc.prepend(banner);
  banner.querySelector("[data-diff-toggle]").addEventListener("click", () => banner.classList.toggle("is-collapsed"));
  banner.querySelector("[data-diff-close]").addEventListener("click", () => banner.remove());
  banner.scrollIntoView({ block: "start" });
}

async function loadPageReviewDiff() {
  const path = annotationPagePath();
  if (!showChanges()) { _pageReviewDiffToken++; _clearInlineReviewDiff(); return; }
  if (!reviewState.activeReviewId || !path) {
    // No path happens whenever a review is made active while no file is open (e.g. from the
    // header picker while on Home/Quick Start) -- there's simply no page to diff yet.
    _clearInlineReviewDiff();
    return;
  }
  const token = ++_pageReviewDiffToken;
  let data;
  try {
    data = await getJson(reviewsApiUrl(`/${encodeURIComponent(reviewState.activeReviewId)}/pages/${encodeURIComponent(path)}/diff`));
  } catch {
    if (token === _pageReviewDiffToken) _clearInlineReviewDiff();
    return;
  }
  if (token !== _pageReviewDiffToken) return;
  if (!data.available || data.unchanged) _clearInlineReviewDiff();
  else _insertInlineReviewDiff(data.sections);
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
    renderReviewChrome({ saved: true });
  } catch (err) {
    console.warn("[workbench] failed to save page review", err);
  }
}

// Submit handler for the shared create/edit dialog: POSTs a new review, or
// PUTs an update to reviewState.editingReviewId when the dialog was opened
// via editReview().
async function submitReviewForm() {
  const title = document.getElementById("reviewTitle")?.value.trim();
  const purpose = document.getElementById("reviewPurpose")?.value.trim() || "";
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
        body: JSON.stringify({ title, purpose, scope, baselineCommit, targetCommit }),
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

// ---------------------------------------------------------------------------------------------
// Review mode: while a review is active and the open page is one of its pages, the header carries
// the review bar (previous/next, where the page is in the review, progress, and an options menu:
// Copy link, Export findings), the page opens with its takeaway (the first lines of its Goal or
// Purpose), and the right panel's Review section is the reviewer's feedback on it: an answer, a
// note, Next page. The takeaway is marked data-annotations-ui, so the annotations observer ignores it.

const TAKEAWAY_HEADINGS = /^(goal|purpose|objective|definition( and detail)?|summary|overview)$/i;

function setText(node, text) { if (node && node.textContent !== text) node.textContent = text; }

// The page's top takeaway: the first paragraph under its Goal/Purpose/Definition heading, else
// its first paragraph; at most two sentences.
function pageTakeaway(doc) {
  const headings = [...doc.querySelectorAll("h2, h3, h4")].filter((h) => !h.closest("[data-annotations-ui]"));
  let para = null;
  const heading = headings.find((h) => TAKEAWAY_HEADINGS.test(h.textContent.trim()));
  for (let n = heading?.nextElementSibling; n && !/^H[1-4]$/.test(n.tagName); n = n.nextElementSibling) if (n.tagName === "P" && n.textContent.trim()) { para = n; break; }
  if (!para) para = [...doc.querySelectorAll(":scope > p")].find((p) => p.textContent.trim() && !p.closest("[data-annotations-ui]"));
  const text = (para?.textContent || "").replace(/\s+/g, " ").trim();
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g);
  // A takeaway shortens the page's point; when its paragraph is already that short, the takeaway
  // would only repeat it, so there is none.
  if (!sentences || sentences.length <= 2) return "";
  return sentences.slice(0, 2).join("").trim();
}

// Where the page sits in the business: its capability (and whether it is a use case or a
// workflow), or its area.
function pageContext(path) {
  const words = (s) => s.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  const cap = path.match(/capabilities\/([^/]+)\/(?:(use-cases|workflows)\/)?/);
  if (cap) return `${words(cap[1])}${cap[2] ? ` · ${cap[2] === "use-cases" ? "use case" : "workflow"}` : ""}`;
  const area = path.match(/^specs\/([^/]+)/);
  return area ? words(area[1]) : "";
}

export function reviewLink() {
  const url = new URL(window.location.origin + window.location.pathname);
  const folder = document.body.dataset.projectRoot;
  if (folder) url.searchParams.set("folder", folder.replace(/\\/g, "/"));
  url.searchParams.set("review", reviewState.activeReviewId);
  if (document.getElementById("reviewOnlyScope")?.checked) url.searchParams.set("scope", "1");
  if (document.getElementById("reviewOnlyModified")?.checked) url.searchParams.set("modified", "1");
  url.searchParams.set("theme", "review");
  return url.toString();
}

// Export findings: the review's findings as Markdown (GET /api/reviews/<id>/export), downloaded.
async function exportFindings() {
  const res = await fetch(reviewsApiUrl(`/${encodeURIComponent(reviewState.activeReviewId)}/export`));
  if (!res.ok) { alert("Could not export the findings."); return; }
  const blob = new Blob([await res.text()], { type: "text/markdown;charset=utf-8" });
  const a = el("a", { href: URL.createObjectURL(blob), download: `${reviewState.activeReviewId}-findings.md` });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
}

// Export as PDF: the server prints the review (a cover, the contents, then the findings, or every
// page with its finding) with the machine's Chrome or Edge. Without one, the print page opens so
// the browser's own Save as PDF can make it.
async function exportPdf(kind, toggle) {
  const id = reviewState.activeReviewId;
  const base = toggle?.textContent;
  if (toggle) { toggle.disabled = true; toggle.textContent = "…"; toggle.title = "Preparing the PDF"; }
  try {
    const res = await fetch(reviewsApiUrl(`/${encodeURIComponent(id)}/pdf?kind=${kind}`));
    if (res.ok) {
      const blob = await res.blob();
      const a = el("a", { href: URL.createObjectURL(blob), download: `${id}-${kind === "full" ? "review" : "findings"}.pdf` });
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 501 && data.printUrl) { window.open(projectApiUrl(data.printUrl.replace(/[?&]folder=[^&]*/, "")), "_blank"); return; }
    alert(data.error || "Could not export the PDF.");
  } finally {
    if (toggle) { toggle.disabled = false; toggle.textContent = base; toggle.title = "Review options"; }
  }
}

function buildHeaderBar(bar) {
  bar.innerHTML = `
    <span class="review-bar-review-wrap">
      <button type="button" class="review-bar-review" data-review-switch-toggle aria-haspopup="menu" aria-expanded="false" title="Switch review">
        <span class="review-bar-review-label">Review</span><span class="review-bar-review-title"></span><span class="review-bar-review-purpose"></span>
      </button>
      <span class="review-bar-switch" role="menu" hidden></span>
    </span>
    <span class="review-bar-divider" aria-hidden="true"></span>
    <button type="button" class="review-bar-step" data-review-step="-1" title="Previous page in this review" aria-label="Previous page">&#8249;</button>
    <span class="review-bar-counter"></span>
    <button type="button" class="review-bar-step" data-review-step="1" title="Next page in this review" aria-label="Next page">&#8250;</button>
    <span class="review-bar-where"><span class="review-bar-title"></span><span class="review-bar-context"></span></span>
    <span class="review-bar-progress" title="Pages assessed"><span class="review-bar-progress-fill"></span></span>
    <span class="review-bar-progress-text"></span>
    <span class="review-bar-menu-wrap">
      <button type="button" class="review-bar-menu-btn" data-review-menu-toggle aria-haspopup="menu" aria-expanded="false" title="Review options">&#8943;</button>
      <span class="review-bar-menu" role="menu" hidden>
        <button type="button" role="menuitem" data-review-menu="summary">Review summary</button>
        <button type="button" role="menuitem" data-review-menu="copy-link">Copy link</button>
        <button type="button" role="menuitem" data-review-menu="pdf-findings">Export findings (PDF)</button>
        <button type="button" role="menuitem" data-review-menu="pdf-full">Export full review (PDF)</button>
        <button type="button" role="menuitem" data-review-menu="export">Findings as Markdown</button>
        <span class="review-bar-menu-sep" role="separator"></span>
        <button type="button" role="menuitemcheckbox" aria-checked="false" data-review-menu="changes" title="Show, on each page, what changed between the review's baseline and target">Show changes since baseline</button>
        <span class="review-bar-menu-sep" role="separator"></span>
        <button type="button" role="menuitem" data-review-menu="close" title="Leave the review: its bar, feedback panel, filters and theme close; your feedback stays saved">Close review</button>
      </span>
    </span>`;
}

// "Saved hh:mm", for the page it was saved on.
let _savedNote = { path: null, text: "" };

export function renderReviewChrome({ saved = false } = {}) {
  const doc = document.getElementById("doc");
  const bar = document.getElementById("reviewHeaderBar");
  const path = annotationPagePath();
  const review = reviewState.detailOpen ? reviewState.activeReview : null;
  const entry = review && path ? review.pages?.[path] : null;
  const order = review ? reviewPageOrder() : [];
  const index = order.indexOf(path);

  // The right panel's feedback: enabled for a page of the review, explained for any other.
  const panel = document.getElementById("pageReview");
  if (panel) {
    if (saved) _savedNote = { path, text: `Saved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` };
    setText(document.getElementById("pageReviewSaved"), _savedNote.path === path ? _savedNote.text : "");
    // A page outside the review says so, without answer buttons or a note box.
    panel.classList.toggle("review-outside", Boolean(review) && !entry);
    const outside = document.getElementById("pageReviewOutside");
    if (outside && outside.hidden !== Boolean(entry || !review)) outside.hidden = Boolean(entry || !review);
    panel.querySelectorAll("[data-review-choice]").forEach((b) => {
      const on = String(Boolean(entry) && b.dataset.reviewChoice === entry.status);
      if (b.getAttribute("aria-checked") !== on) b.setAttribute("aria-checked", on);
      if (b.disabled !== !entry) b.disabled = !entry;
    });
    const note = document.getElementById("pageReviewNote");
    if (note && note.disabled !== !entry) note.disabled = !entry;
    const next = document.getElementById("pageReviewNextPage");
    if (next) { const off = !order.length || (index >= 0 && index >= order.length - 1); if (next.disabled !== off) next.disabled = off; }
  }

  document.body.classList.toggle("review-active", Boolean(review));
  if (bar) {
    if (!review) { if (!bar.hidden) bar.hidden = true; }
    else {
      if (!bar.firstElementChild) buildHeaderBar(bar);
      if (bar.hidden) bar.hidden = false;
      setText(bar.querySelector(".review-bar-review-title"), review.title || review.id);
      setText(bar.querySelector(".review-bar-review-purpose"), review.purpose || "");
      const reviewBtn = bar.querySelector(".review-bar-review");
      const tip = [review.title || review.id, review.purpose].filter(Boolean).join(" — ");
      if (reviewBtn && reviewBtn.title !== tip) reviewBtn.title = tip;
    }
  }
  if (!entry) {
    doc?.querySelectorAll(":scope > .review-takeaway").forEach((n) => n.remove());
    document.body.classList.remove("review-mode");
    if (bar && review) {
      setText(bar.querySelector(".review-bar-counter"), `– / ${order.length}`);
      setText(bar.querySelector(".review-bar-title"), document.getElementById("docTitle")?.textContent?.trim() || "");
      setText(bar.querySelector(".review-bar-context"), path ? "Not part of this review" : "");
      bar.querySelectorAll("[data-review-step]").forEach((b) => { if (b.disabled) b.disabled = false; });
      updateBarProgress(bar);
    }
    return;
  }
  document.body.classList.add("review-mode");

  // The takeaway, at the top of the page.
  if (doc && !doc.querySelector(`:scope > .review-takeaway[data-path="${CSS.escape(path)}"]`)) {
    doc.querySelectorAll(":scope > .review-takeaway").forEach((n) => n.remove());
    const takeaway = el("p", { class: "review-takeaway", "data-annotations-ui": "", "data-path": path });
    takeaway.textContent = pageTakeaway(doc);
    if (takeaway.textContent) doc.prepend(takeaway);
  }

  // The bar, in the header.
  if (!bar) return;
  setText(bar.querySelector(".review-bar-counter"), index >= 0 ? `${index + 1} / ${order.length}` : `– / ${order.length}`);
  bar.querySelectorAll("[data-review-step]").forEach((b) => {
    const off = index < 0 ? false : Number(b.dataset.reviewStep) < 0 ? index <= 0 : index >= order.length - 1;
    if (b.disabled !== off) b.disabled = off;
  });
  setText(bar.querySelector(".review-bar-title"), document.getElementById("docTitle")?.textContent?.trim() || path.split("/").pop());
  setText(bar.querySelector(".review-bar-context"), pageContext(path));
  updateBarProgress(bar);
  // The last page's Next ends the review: Finish review opens its summary.
  const next = document.getElementById("pageReviewNextPage");
  const finish = index >= 0 && index === order.length - 1;
  if (next) {
    if (next.disabled) next.disabled = false;
    const label = finish ? "Finish review ›" : "Next page ›";
    setText(next, label);
    if (next.dataset.finish !== String(finish)) next.dataset.finish = String(finish);
  }
}

function updateBarProgress(bar) {
  const { total, done } = reviewProgress();
  const fill = bar.querySelector(".review-bar-progress-fill");
  const width = `${total ? Math.round((100 * done) / total) : 0}%`;
  if (fill && fill.style.width !== width) fill.style.width = width;
  setText(bar.querySelector(".review-bar-progress-text"), `${done} of ${total} assessed`);
  // The right panel says the same, from the same count.
  updateReviewProgress();
}

// The review's own page: the feedback listed by answer, and Mark review complete.
export function openReviewSummary(reviewId = reviewState.activeReviewId) {
  if (reviewId) loadFile(`work/reviews/${reviewId}.json`);
}

function renderReviewSwitch(bar) {
  const list = bar.querySelector(".review-bar-switch");
  if (!list) return;
  list.innerHTML = reviewState.list.map((r) => `
    <button type="button" role="menuitem" data-review-switch="${escapeHtml(r.id)}" class="${r.id === reviewState.activeReviewId ? "is-active" : ""}">
      <span class="review-bar-switch-title">${escapeHtml(r.title || r.id)}${(r.lifecycleStatus || "active") === "closed" ? " · complete" : ""}</span>
      ${r.purpose ? `<span class="review-bar-switch-purpose">${escapeHtml(r.purpose)}</span>` : ""}
    </button>`).join("") + `<button type="button" role="menuitem" data-review-switch="">Leave review mode</button>`;
}

function closeReviewMenu() {
  const bar = document.getElementById("reviewHeaderBar");
  for (const [menuSel, toggleSel] of [[".review-bar-menu", "[data-review-menu-toggle]"], [".review-bar-switch", "[data-review-switch-toggle]"]]) {
    const menu = bar?.querySelector(menuSel);
    if (menu && !menu.hidden) { menu.hidden = true; bar.querySelector(toggleSel)?.setAttribute("aria-expanded", "false"); }
  }
}

function wireReviewChrome() {
  const bar = document.getElementById("reviewHeaderBar");
  if (bar && !bar.dataset.wired) {
    bar.dataset.wired = "1";
    bar.addEventListener("click", async (event) => {
      const step = event.target.closest("[data-review-step]");
      if (step) { goToReviewPage(Number(step.dataset.reviewStep)); return; }
      const switchToggle = event.target.closest("[data-review-switch-toggle]");
      if (switchToggle) {
        const list = bar.querySelector(".review-bar-switch");
        const opening = list.hidden;
        closeReviewMenu();
        if (opening) { await fetchReviewList(); renderReviewSwitch(bar); list.hidden = false; switchToggle.setAttribute("aria-expanded", "true"); }
        return;
      }
      const switchTo = event.target.closest("[data-review-switch]");
      if (switchTo) {
        closeReviewMenu();
        if (switchTo.dataset.reviewSwitch) { await openReview(switchTo.dataset.reviewSwitch); openReviewSummary(); }
        else leaveReview();
        return;
      }
      if (event.target.closest("[data-review-menu-toggle]")) {
        const menu = bar.querySelector(".review-bar-menu");
        menu.hidden = !menu.hidden;
        menu.querySelector('[data-review-menu="changes"]')?.setAttribute("aria-checked", String(showChanges()));
        event.target.closest("[data-review-menu-toggle]").setAttribute("aria-expanded", String(!menu.hidden));
        return;
      }
      const item = event.target.closest("[data-review-menu]");
      if (!item) return;
      closeReviewMenu();
      if (item.dataset.reviewMenu === "export") { await exportFindings(); return; }
      if (item.dataset.reviewMenu === "pdf-findings" || item.dataset.reviewMenu === "pdf-full") {
        await exportPdf(item.dataset.reviewMenu === "pdf-full" ? "full" : "findings", bar.querySelector("[data-review-menu-toggle]"));
        return;
      }
      if (item.dataset.reviewMenu === "summary") { openReviewSummary(); return; }
      if (item.dataset.reviewMenu === "close") { leaveReview(); return; }
      if (item.dataset.reviewMenu === "changes") { setShowChanges(!showChanges()); loadPageReviewDiff(); return; }
      const link = reviewLink();
      const toggle = bar.querySelector("[data-review-menu-toggle]");
      try { await navigator.clipboard.writeText(link); toggle.title = "Link copied"; toggle.classList.add("is-done"); }
      catch { window.prompt("Copy this link to the review:", link); }
      setTimeout(() => { toggle.title = "Review options"; toggle.classList.remove("is-done"); }, 1500);
    });
    document.addEventListener("click", (event) => {
      const inside = (typeof event.composedPath === "function" ? event.composedPath() : []).some((n) => n instanceof Element && (n.classList?.contains("review-bar-menu-wrap") || n.classList?.contains("review-bar-review-wrap")));
      if (!inside) closeReviewMenu();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeReviewMenu(); });
  }
  const panel = document.getElementById("pageReview");
  if (panel && !panel.dataset.choicesWired) {
    panel.dataset.choicesWired = "1";
    panel.addEventListener("click", (event) => {
      const choice = event.target.closest("[data-review-choice]");
      if (choice) {
        const statusSelect = document.getElementById("pageReviewStatus");
        // Choosing the selected answer again clears it.
        statusSelect.value = statusSelect.value === choice.dataset.reviewChoice ? "Not reviewed" : choice.dataset.reviewChoice;
        savePageReview();
        return;
      }
      const next = event.target.closest("#pageReviewNextPage");
      if (next) { if (next.dataset.finish === "true") openReviewSummary(); else goToReviewPage(1); }
    });
  }
}

// Leaving review mode (Close review): no review is active, and what opening it changed is undone:
// the changes panel and takeaway, the review's tree filters, the review link in the address bar,
// and a theme the link applied for the session. The feedback stays saved in the review.
function leaveReview() {
  reviewState.activeReviewId = null;
  reviewState.activeReview = null;
  try { localStorage.removeItem(ACTIVE_REVIEW_KEY); } catch (_) {}
  _pageReviewDiffToken++;
  _pageReviewDiffCacheKey = null;
  _clearInlineReviewDiff();
  document.getElementById("doc")?.querySelectorAll(":scope > .review-takeaway").forEach((n) => n.remove());
  for (const id of ["reviewOnlyScope", "reviewOnlyModified"]) {
    const box = document.getElementById(id);
    if (box?.checked) box.checked = false;
  }
  const url = new URL(window.location.href);
  if (["review", "scope", "modified", "theme"].some((k) => url.searchParams.has(k))) {
    for (const k of ["review", "scope", "modified", "theme"]) url.searchParams.delete(k);
    history.replaceState(history.state, "", url);
  }
  restoreStoredTheme();
  hideActiveReview();
  renderReviewPickerHeader();
}

// Mark review complete / Reopen review, from the review's page: its lifecycle changes, and the
// page shows it.
async function completeReview(reviewId, complete) {
  await setReviewLifecycleStatus(reviewId, complete);
  await fetchReviewList();
  if (reviewState.activeReviewId === reviewId) await fetchActiveReview();
  renderReviewChrome();
  openReviewSummary(reviewId);
}

// A link to a review (?review=<id>, with scope=1, modified=1, theme=review) opens it: the review
// becomes active, its tree filters and theme apply (the theme for this session only, see
// theme.js), and, when the link names no page, its first page. Returns that page, or null.
export async function applyReviewLink({ applySessionTheme } = {}) {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("review");
  if (!id) return null;
  await openReview(id);
  if (!reviewState.activeReview) return null;
  const options = reviewState.activeReview.options || {};
  const scopeBox = document.getElementById("reviewOnlyScope");
  const modifiedBox = document.getElementById("reviewOnlyModified");
  if (scopeBox) scopeBox.checked = params.has("scope") ? params.get("scope") === "1" : Boolean(options.scopeOnly);
  if (modifiedBox) modifiedBox.checked = params.has("modified") ? params.get("modified") === "1" : Boolean(options.modifiedOnly);
  const theme = params.get("theme") || options.theme;
  if (theme && applySessionTheme) applySessionTheme(theme);
  updateTreeReviewIcons();
  updatePageReviewNav();
  return params.get("path") ? null : reviewPageOrder()[0] || null;
}

// The DOM event wiring for this feature's own controls (per-page status/note, prev/next, the
// create/edit dialog, the reviews list) — previously nested inside app.js's initAnnotations(),
// even though none of it is annotation-specific; called separately now.
export function initReviewWidgets() {
  document.getElementById("doc")?.addEventListener("click", (event) => {
    const openButton = event.target.closest("[data-review-document-open]");
    if (openButton) {
      // Continue reviewing: the review becomes active and opens on its first page not yet reviewed.
      const id = openButton.dataset.reviewDocumentOpen;
      openReview(id).then(() => {
        const pages = reviewState.activeReview?.pages || {};
        const order = reviewPageOrder();
        const next = order.find((p) => (pages[p]?.status || "Not reviewed") === "Not reviewed") || order[0];
        if (next) loadFile(next);
      });
      return;
    }
    const completeButton = event.target.closest("[data-review-complete], [data-review-reopen]");
    if (completeButton) {
      const id = completeButton.dataset.reviewComplete || completeButton.dataset.reviewReopen;
      completeReview(id, Boolean(completeButton.dataset.reviewComplete));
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
  document.getElementById("reviewOnlyScope")?.addEventListener("change", () => {
    updateTreeReviewIcons();
    updatePageReviewNav();
  });
  wireReviewChrome();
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
