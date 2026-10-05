// Left-panel tree — extracted from app.js: /api/tree loading, folder collapse state, tree
// scroll-viewport persistence, nav selection highlighting, and the per-file review-status /
// plan-impact badges. app.js still owns activeMenu, the project storage scope and the "Changed
// files" list; those are injected.

import { getJson } from "../services/api-client.js";
import { el } from "../services/dom.js";
import { getCurrentPath } from "../services/router.js";

let getActiveMenu = () => "";
let projectStorageScope = () => "default";
let setIndexStatus = () => {};
let getChangedFiles = () => new Set();
let showChanges = () => {};
let setPlanImpacts = () => {};
let impactStatusForPath = () => "";
let impactDetailForPath = () => null;
let impactStatusLabel = () => "";
let impactChangeSummary = () => "";
let loadFile = async () => {};
let loadPrototype = async () => {};
let getReviewState = () => ({ activeReview: null });

export function init(deps) {
  ({ getActiveMenu, projectStorageScope, setIndexStatus, getChangedFiles, showChanges, setPlanImpacts, impactStatusForPath, impactDetailForPath, impactStatusLabel, impactChangeSummary, loadFile, loadPrototype, getReviewState } = deps);
}

const TREE_VIEWPORT_KEY = "mde-workbench:tree-viewport";

let currentTree = [];
let currentTreeViews = {};  // {folder path (normalized, e.g. "specs/requirements"): view file path}, from /api/tree's "views"
let currentDefaultFile = "";  // settings.ui.defaultFile, from /api/tree's "defaultFile"

function getTreeScrollContainer() {
  return document.querySelector(".left-scroll-section") || document.getElementById("tree");
}

// A viewport waiting to be restored (loadTree restores it on the next frame). A second loadTree
// before that frame (the startup build arriving right after the first load) must keep it, not
// capture the not-yet-restored 0 and save that over the stored position.
let pendingViewport = null;

function captureTreeViewport() {
  if (pendingViewport) return pendingViewport;
  const container = getTreeScrollContainer();
  if (!container) return null;
  return {
    scrollTop: container.scrollTop,
    scrollLeft: container.scrollLeft,
  };
}

function restoreTreeViewport(viewport) {
  if (!viewport) return;
  const container = getTreeScrollContainer();
  if (!container) return;
  container.scrollTop = viewport.scrollTop || 0;
  container.scrollLeft = viewport.scrollLeft || 0;
}

function loadStoredTreeViewport() {
  try {
    const raw = sessionStorage.getItem(treeViewportStorageKey());
    if (!raw) return null;
    const data = JSON.parse(raw);
    return {
      scrollTop: Number(data.scrollTop) || 0,
      scrollLeft: Number(data.scrollLeft) || 0,
    };
  } catch (_) {
    return null;
  }
}

function saveTreeViewport(viewport = captureTreeViewport()) {
  if (!viewport) return;
  try {
    sessionStorage.setItem(treeViewportStorageKey(), JSON.stringify(viewport));
  } catch (_) {
    // ignore storage failures
  }
}

function treeViewportStorageKey() {
  return `${TREE_VIEWPORT_KEY}:${projectStorageScope()}:${getActiveMenu() || "default"}`;
}

function collectNodeIds(nodes, parentId) {
  const ids = new Set();
  for (const node of nodes) {
    if (!node || node.name === "_files") continue;
    const nodeId = parentId ? `${parentId}/${node.name}` : node.name;
    ids.add(nodeId);
    for (const id of collectNodeIds(node.folders || [], nodeId)) ids.add(id);
  }
  return ids;
}

async function loadTree() {
  const root = document.getElementById("tree");
  // The "Loading…" placeholder is not a tree: a second load arriving while the first is still
  // fetching (the startup rebuild's notice) would capture its scroll of 0 and restore that last.
  const hasExistingTree = !!(root && [...root.children].some((el) => !el.classList.contains("tree-loading")));
  // On a full browser refresh there is no live tree yet, so prefer the
  // stored viewport over the fresh 0,0 scroll position.
  const viewport = hasExistingTree
    ? (captureTreeViewport() || loadStoredTreeViewport())
    : (loadStoredTreeViewport() || captureTreeViewport());
  const existingTreeHtml = hasExistingTree && root ? root.innerHTML : "";
  if (root) root.innerHTML = `<span class="tree-loading">Loading…</span>`;
  if (root && hasExistingTree) root.innerHTML = existingTreeHtml;
  let payload;
  try {
    const params = new URLSearchParams({ menu: getActiveMenu() });
    payload = await getJson(`/api/tree?${params.toString()}`);
  } catch (err) {
    console.error("[workbench] loadTree: fetch FAILED", err);
    if (hasExistingTree) return;
    if (root) root.innerHTML = `<span class="tree-loading">Error: ${String(err)}</span>`;
    return;
  }
  if (payload && payload.version !== undefined) {
    setIndexStatus({ version: payload.version, indexing: !!payload.indexing });
  }
  // Server returns { indexing: true } while the background rebuild is running.
  const rawTree = Array.isArray(payload) ? payload : (payload.tree || []);
  setPlanImpacts(payload);
  if (getChangedFiles().size) showChanges();
  const tree = rawTree;
  currentTree = tree;
  currentTreeViews = (payload && payload.views) || {};
  currentDefaultFile = (payload && payload.defaultFile) || "";
  if (payload.indexing && !tree.length) {
    setIndexStatus({ version: payload.version, indexing: true });
    if (hasExistingTree) return;
    if (root) root.innerHTML = `<span class="tree-loading">Indexing…</span>`;
    return;
  }
  // Every folder starts collapsed unless the user opened it earlier (see EXPAND_KEY). Forget
  // remembered folders that no longer exist.
  const allIds = collectNodeIds(tree, "");
  const expanded = loadExpandedSet();
  const kept = new Set([...expanded].filter((id) => allIds.has(id)));
  if (kept.size !== expanded.size) saveExpandedSet(kept);

  if (root) root.innerHTML = "";
  for (const item of tree) root && root.appendChild(renderTreeNode(item, ""));
  applyNavSelection();
  updateTreeReviewIcons();
  // Keep the selected file/plan visible after auto-refresh by expanding its
  // ancestor folders in the rebuilt tree.
  revealSelectedTreePath();
  pendingViewport = viewport;
  requestAnimationFrame(() => {
    if (pendingViewport !== viewport) return; // a later load restores its own
    pendingViewport = null;
    restoreTreeViewport(viewport);
    saveTreeViewport(viewport);
  });
}

// The tree remembers which folders the user EXPANDED, per project and menu. Anything not in that
// set starts collapsed: every folder on a first visit, a folder that appears later, and another
// project's folders. (It used to remember collapsed folders, so anything it had not seen yet, e.g.
// after switching project, opened expanded.)
const EXPAND_KEY = "mde-workbench:tree-expanded";

function expandKey() {
  const project = (document.body && document.body.dataset.projectRoot) || "";
  return `${EXPAND_KEY}:${project}:${getActiveMenu() || "default"}`;
}

function loadExpandedSet() {
  try {
    const raw = localStorage.getItem(expandKey());
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (_) {
    return new Set();
  }
}

function saveExpandedSet(set) {
  try {
    localStorage.setItem(expandKey(), JSON.stringify([...set]));
  } catch (_) { /* ignore */ }
}

// Opening a folder opens just that level: its subfolders show collapsed.
function collapseImmediateChildFolders(children, expandedSet) {
  if (!(children instanceof HTMLElement)) return;
  for (const item of Array.from(children.children)) {
    const header = item.firstElementChild;
    if (!(header instanceof HTMLElement) || !header.classList.contains("folder-toggle")) continue;
    const childNodeId = header.dataset.nodeId || "";
    if (childNodeId) expandedSet.delete(childNodeId);
    const childChildren = header.nextElementSibling;
    if (childChildren instanceof HTMLElement) childChildren.style.display = "none";
    const childChevron = header.querySelector(".chevron");
    if (childChevron) childChevron.textContent = "\u25B8";
  }
}

// After a rebuild, the selected file/plan can still be known even if its
// ancestor folders were left collapsed in stored state. Re-open those
// ancestors so auto-refresh does not hide the user's current location.
function revealSelectedTreePath() {
  const expanded = loadExpandedSet();
  let changed = false;
  document.querySelectorAll(".folder-toggle.selected[data-node-id]").forEach((header) => {
    const children = header.nextElementSibling;
    if (!(children instanceof HTMLElement)) return;
    children.style.display = "";
    const chevron = header.querySelector(".chevron");
    if (chevron) chevron.textContent = "▾";
    const nodeId = header.dataset.nodeId || "";
    if (nodeId && !expanded.has(nodeId)) {
      expanded.add(nodeId);
      changed = true;
    }
  });
  if (changed) {
    saveExpandedSet(expanded);
  }
}

function normalizeNavPath(path) {
  return String(path || "").replace(/\\/g, "/").replace(/\/+$/, "");
}

// normalizeNavPath deliberately leaves a "./" prefix alone (every other caller compares two
// values that already agree on having one, or not, from the same source) — but a config-authored
// path like workbench.json's "views" key ("specs/requirements") never has one, while /api/tree's
// own node.path values always do ("./specs/requirements"), so a view lookup needs both forms
// folded to the same shape before comparing. Only strips a SINGLE leading "./", never "../".
function stripLeadingDotSlash(path) {
  return normalizeNavPath(path).replace(/^\.\//, "");
}

function pathMatchesNavTarget(current, target) {
  const currentPathNorm = normalizeNavPath(current);
  const targetPathNorm = normalizeNavPath(target);
  if (!currentPathNorm || !targetPathNorm) return false;
  return currentPathNorm === targetPathNorm || currentPathNorm.startsWith(`${targetPathNorm}/`);
}

function applyNavSelection() {
  const current = normalizeNavPath(getCurrentPath());

  document.querySelectorAll(".file-link.selected, .folder-toggle.selected, .nav-shortcut.selected").forEach((el) => {
    el.classList.remove("selected");
  });

  document.querySelectorAll(".nav-shortcut").forEach((el) => {
    const kind = (el.dataset.navKind || "").toLowerCase();
    const targetPath = normalizeNavPath(el.dataset.path || "");
    const isSelected = kind === "home"
      ? !current
      : kind === "types"
      ? current === "__types__"
      : kind === "tags"
      ? current === "__tags__"
      : kind === "graph"
      ? current === "__graph__"
      : kind === "current"
      ? current === "__current__"
      : kind === "releases"
      ? current === "__releases__"
      : kind === "git-issues"
      ? current === "__git-issues__"
      : kind === "timeline"
      ? current === "__timeline__"
      : !!targetPath && current === targetPath;
    el.classList.toggle("selected", isSelected);
  });

  document.querySelectorAll(".folder-toggle[data-path]").forEach((el) => {
    if (pathMatchesNavTarget(current, el.dataset.path || "")) {
      el.classList.add("selected");
    }
  });

  document.querySelectorAll(".file-link[data-path]").forEach((el) => {
    if (normalizeNavPath(el.dataset.path || "") === current) {
      el.classList.add("selected");
    }
  });
  // Whatever the user opened stays in sight: its folders open, wherever it was opened from (a deep
  // link, a link in a document, back/forward). Not the landing page, which opens by itself: on a
  // first visit every folder stays collapsed.
  if (revealSuppressed) revealSuppressed = false;
  else revealSelectedTreePath();
}

let revealSuppressed = false;
// The next selection is not revealed (the landing page opening the tree's first file).
function suppressNextReveal() { revealSuppressed = true; }

function firstFilePathFromTree(nodes) {
  for (const node of nodes || []) {
    const files = Array.isArray(node.files) ? node.files : [];
    if (files.length && files[0]?.path) return normalizeNavPath(files[0].path);
    const nested = firstFilePathFromTree(node.folders || []);
    if (nested) return nested;
  }
  return "";
}

function renderTreeNode(node, parentId) {
  const wrap = el("div", { "data-review-folder-row": "1" });
  if (node.leaf_file && (node.files || []).length === 1 && !(node.folders || []).length) {
    return renderFileLink(node.files[0]);
  }
  if (node.name === "_files") {
    // Render as a collapsible "Files" folder so collapse-all works.
    return renderTreeNode({ name: "_files_bucket", label: "Files", folders: [], files: node.files || [] }, parentId);
  }

  const nodeId = parentId ? `${parentId}/${node.name}` : node.name;
  const isCollapsed = !loadExpandedSet().has(nodeId);

  // Prototype app folders: path === "plans/<plan>/prototypes/ui.<name>"
  const isProtoApp = node.path && node.path.includes("/prototypes/") && node.name.startsWith("ui.");

  const header = el("div", { class: "folder folder-toggle", "data-node-id": nodeId });
  if (node.path) header.dataset.path = node.path;
  const chevron = el("span", { class: "chevron", text: isCollapsed ? "▸" : "▾" });
  const label = el("span", { class: "folder-label", text: node.label || node.name });
  header.appendChild(chevron);
  header.appendChild(label);
  // Folder-level badge: aggregated bottom-up from descendant file/folder
  // badges in updateTreeReviewIcons (not a path-prefix match), because a
  // node here may be a synthetic grouping section (e.g. a "Specs" label
  // spanning specs/architecture + specs/design + the metamodel-expanded
  // requirements folder) with no single filesystem path of its own.
  const changedFolderIcon = el("span", { class: "review-changed-icon", "data-changed-folder": "1", text: "●" });
  changedFolderIcon.title = "Contains pages changed between the review's baseline and target commit";
  changedFolderIcon.hidden = true;
  header.appendChild(changedFolderIcon);

  if (isProtoApp) {
    const openBtn = el("span", { class: "proto-tree-btn", text: "▶" });
    openBtn.title = "Open prototype";
    openBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      // path = "plans/<plan>/prototypes/ui.<name>", extract plan + folder name
      const parts = (node.path || "").split("/");
      const planId = parts[1] || "";
      loadPrototype(`${planId}/${node.name}`);
    });
    header.appendChild(openBtn);
  }

  const children = el("div", { class: "folder-children" });
  if (isCollapsed) children.style.display = "none";

  for (const file of node.files || []) children.appendChild(renderFileLink(file));
  for (const folder of node.folders || []) children.appendChild(renderTreeNode(folder, nodeId));

  const toggleCollapse = () => {
    const set = loadExpandedSet();
    if (set.has(nodeId)) {
      set.delete(nodeId);
      children.style.display = "none";
      chevron.textContent = "▸";
    } else {
      set.add(nodeId);
      children.style.display = "";
      collapseImmediateChildFolders(children, set);
      chevron.textContent = "▾";
    }
    saveExpandedSet(set);
  };

  // Clicking a folder toggles collapse. A folder whose own project-relative PATH matches a
  // config-declared view (workbench.json's "views" key, e.g. "specs/requirements") also opens
  // that view file in the main panel — e.g. clicking the "requirements" folder under Specs shows
  // views/requirements.md. Matched by path, not by display label: navigation.json is free to
  // label/nest a folder however it wants (a project's own casing, a synonym, a deeper grouping),
  // and the underlying folder — the thing a view is actually ABOUT — is still found.
  // stripLeadingDotSlash (not normalizeNavPath alone, which leaves "./" as-is) so
  // "./specs/requirements" (as /api/tree reports node.path) and "specs/requirements" (as
  // workbench.json declares its "views" keys) compare equal.
  // A folder without a view opens its own README.md, when it has one (the Evidence folder's
  // README.md is its Evidence Package summary).
  const readme = (node.files || []).find((f) => /(^|\/)readme\.md$/i.test(f.path || ""));
  const viewPath = (node.path ? currentTreeViews[stripLeadingDotSlash(node.path)] : undefined) || readme?.path;
  header.addEventListener("click", () => {
    toggleCollapse();
    if (viewPath) loadFile(viewPath);
  });
  if (viewPath) {
    header.classList.add("folder-has-view");
    header.title = readme && viewPath === readme.path ? `Click for ${node.label}'s README` : `Click for the ${node.label} overview`;
  }

  wrap.appendChild(header);
  wrap.appendChild(children);
  return wrap;
}

function renderFileLink(file) {
  const row = el("div", { class: "file-row", "data-review-file-row": file.path });
  const link = el("a", { class: "file-link", href: "#" });
  link.dataset.path = file.path;
  const status = impactStatusForPath(file.path);
  const detail = impactDetailForPath(file.path);
  if (status) {
    link.classList.add("file-link-impacted", `file-link-impacted-${status}`);
    link.title = `${file.path} (impacted by selected plan)`;
  } else {
    link.title = file.path;
  }
  link.appendChild(el("span", { class: "file-link-label", text: treeFileLabel(file) }));
  const changedIcon = el("span", { class: "review-changed-icon", "data-changed-path": file.path, text: "●" });
  changedIcon.title = "Changed between the review's baseline and target commit";
  changedIcon.hidden = true;
  link.appendChild(changedIcon);
  const reviewIcon = el("span", { class: "review-status-icon", "data-review-path": file.path });
  reviewIcon.hidden = true;
  link.appendChild(reviewIcon);
  if (status) {
    const badge = el("span", { class: `plan-impact-badge plan-impact-badge-${status}`, text: impactStatusLabel(status) });
    badge.title = "Impacted by selected plan";
    link.appendChild(badge);
    const summary = impactChangeSummary(detail);
    if (summary) {
      const change = el("span", { class: "plan-impact-change", text: summary });
      change.title = "Lines added / deleted by matching plan commits";
      link.appendChild(change);
    }
  }
  link.addEventListener("click", (e) => {
    e.preventDefault();
    loadFile(file.path);
  });
  row.appendChild(link);
  return row;
}

// Refresh the review-status icon on every tree file link from the active
// review session's pages map. Called after loading/saving a review, and
// after a tree rebuild, so the nav reflects the latest saved status without
// needing a full tree re-render.
function updateTreeReviewIcons() {
  const reviewState = getReviewState();
  // Badges are scoped to actually having a review's detail open, not merely
  // to a review existing in the background or being highlighted in the list
  // — otherwise the tree would show stale changed/status dots for a review
  // the user isn't currently looking at.
  const pages = reviewState.detailOpen ? (reviewState.activeReview?.pages || {}) : {};
  // "changed" isn't limited to the review's scoped page set — a file can be
  // genuinely changed between baseline/target while sitting outside the
  // review's scope (e.g. reviewing "requirements" but browsing over to
  // architecture/overview.md, which the per-page diff endpoint already
  // supports regardless of scope). changedFiles carries every changed path,
  // so the badge reflects reality even for pages with no "pages" entry.
  const changedFiles = new Set(reviewState.detailOpen ? (reviewState.activeReview?.changedFiles || []) : []);
  const isChanged = (path) => {
    const key = stripLeadingDotSlash(path);
    return Boolean(pages[key]?.changed) || changedFiles.has(key);
  };

  document.querySelectorAll("[data-review-path]").forEach((icon) => {
    const path = stripLeadingDotSlash(icon.dataset.reviewPath);
    const status = pages[path]?.status;
    if (status && REVIEW_STATUSES.includes(status) && status !== "Not reviewed") {
      icon.textContent = REVIEW_STATUS_ICONS[status] || "";
      icon.title = `Review: ${status}`;
      icon.className = `review-status-icon review-status-${status.replace(/\s+/g, "-").toLowerCase()}`;
      icon.hidden = false;
    } else {
      icon.hidden = true;
    }
  });
  document.querySelectorAll("[data-changed-path]").forEach((icon) => {
    icon.hidden = !isChanged(icon.dataset.changedPath);
  });

  const onlyModified = reviewState.activeReviewId && document.getElementById("reviewOnlyModified")?.checked;
  document.querySelectorAll("[data-review-file-row]").forEach((row) => {
    row.hidden = onlyModified && !isChanged(row.dataset.reviewFileRow);
  });

  // Folder-level "contains a changed page" is aggregated bottom-up from the
  // actual rendered subtree rather than a path-prefix match, because a
  // folder row here may be a synthetic grouping section (e.g. a tree.json
  // "Specs" label spanning several unrelated real folders) with no single
  // filesystem path of its own. Every descendant file's changed-badge is a
  // direct descendant of the row's .folder-children, at any depth, so a
  // single scoped descendant query already covers nested folders too.
  document.querySelectorAll("[data-review-folder-row]").forEach((row) => {
    const anyChanged = [...row.querySelectorAll(":scope > .folder-children [data-changed-path]")]
      .some((el) => !el.hidden);
    const icon = row.querySelector(":scope > .folder > [data-changed-folder]");
    if (icon) icon.hidden = !anyChanged;
    row.hidden = onlyModified ? !anyChanged : false;
  });
}

function treeFileLabel(file) {
  const label = file.label || file.title || file.path || "";
  // Left-panel display only: keep paths unchanged, but hide the common
  // Markdown extension from file labels to make spec trees easier to scan.
  return label.toLowerCase().endsWith(".md") ? label.slice(0, -3) : label;
}

const REVIEW_STATUSES = ["Not reviewed", "Looks correct", "Needs change", "Needs clarification", "Not applicable"];
const REVIEW_STATUS_ICONS = {
  "Not reviewed": "○",
  "Looks correct": "✓",
  "Needs change": "!",
  "Needs clarification": "?",
  "Not applicable": "—",
};

// Tree payload state read by app.js's loadHome()/restoreMenuView().
function getCurrentTree() { return currentTree; }
function getCurrentDefaultFile() { return currentDefaultFile; }

export { loadTree, applyNavSelection, suppressNextReveal, updateTreeReviewIcons, normalizeNavPath, firstFilePathFromTree, getTreeScrollContainer, saveTreeViewport, getCurrentTree, getCurrentDefaultFile };
