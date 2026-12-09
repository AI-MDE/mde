// Left-panel tree — extracted from app.js: /api/tree loading, folder collapse state, tree
// scroll-viewport persistence, nav selection highlighting, and the per-file review-status /
// plan-impact badges. app.js still owns activeMenu, the project storage scope and the "Changed
// files" list; those are injected.

import { getJson } from "../services/api-client.js";
import { el } from "../services/dom.js";
import { getCurrentPath } from "../services/router.js";
import { Address } from "../services/address.js";
import { TreeStatusFilter } from "./tree-status-filter.js";
import { TreeTabs } from "./tree-tabs.js";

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
  statusFilter = new TreeStatusFilter({ getReviewState, getChangedFiles, impactStatusForPath: (p) => impactStatusForPath(p) });
  treeTabs = new TreeTabs({ onChange: () => renderTreeRoot({ reveal: false }) });
}

// The left panel's tabs (components/tree-tabs.js): the tree shows the active tab's sections.
let treeTabs = null;
const tabTree = () => (treeTabs ? treeTabs.select(currentTree) : currentTree);

// The status filter (components/tree-status-filter.js): which statuses apply, and which files have one.
let statusFilter = null;
// The test of the chosen status, made once per render of the tree (renderTreeRoot).
let statusTest = () => true;

const TREE_VIEWPORT_KEY = "mde-workbench:tree-viewport";

let currentTree = [];
let currentTreeViews = {};  // {folder path (normalized, e.g. "specs/requirements"): view file path}, from /api/tree's "views"
let currentDefaultFile = "";  // settings.ui.defaultFile, from /api/tree's "defaultFile"
let currentTreeTypes = [];    // the concept types present in the tree: [{type, count, icon}], from /api/tree's "types"

// The tree filter (the name box and type list above the tree). While it is active the tree shows
// only the matching files and their folders, all open; the user's own open folders are neither
// shown nor overwritten, and come back when the filter is cleared.
const treeFilter = { text: "", type: "", status: "" };
const treeFilterActive = () => Boolean(treeFilter.text || treeFilter.type || treeFilter.status);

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

// Debugging hook: every click on a tree node (a folder or a file) calls this first, before the
// node opens. Set a breakpoint here (DevTools → Sources → components/tree-nav.js) to trace a
// click from the start; window.mdeTreeClickLog = true also logs each click to the console.
function treeNodeClicked(kind, path, nodeId) {
  if (window.mdeTreeClickLog) console.log("[tree] click", kind, path, nodeId ?? "");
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

  currentTreeTypes = (payload && payload.types) || [];
  // The navigation file's tabs, panel parts and buttons (absent: workbench.json's own navigation).
  treeTabs?.setLayout(payload.layout || null);
  initTreeFilter();
  renderTreeFilterTypes();
  renderTreeFilterStatus();
  renderTreeRoot();
  // Git's statuses are read beside the tree, after it is shown: the filter offers them once read.
  statusFilter?.refresh().then(() => {
    renderTreeFilterStatus();
    if (treeFilter.status) renderTreeRoot({ reveal: false });
  });
  if (treeFilterActive()) return; // a filtered tree's scroll is not the user's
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
// Folders the user has just closed. Closing a folder that has a view or README also opens that
// page, which is inside the folder, so revealing it would open the folder straight back up. A
// closed folder therefore stays closed while the same page is shown; once the user moves to
// another page (`anchor` changes), revealing opens folders again, a closed one included.
const closedByUser = { ids: new Set(), anchor: undefined };

function revealSelectedTreePath() {
  const current = normalizeNavPath(getCurrentPath());
  if (closedByUser.ids.size) {
    if (closedByUser.anchor === undefined) closedByUser.anchor = current; // the page the close opened
    else if (closedByUser.anchor !== current) { closedByUser.ids.clear(); closedByUser.anchor = undefined; }
  }
  const expanded = loadExpandedSet();
  let changed = false;
  document.querySelectorAll(".folder-toggle.selected[data-node-id]").forEach((header) => {
    if (closedByUser.ids.has(header.dataset.nodeId || "")) return;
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
  // And scrolled to, when it is out of sight (Next/Previous in a review, a link, back/forward).
  const selected = document.querySelector(".file-link.selected");
  const box = getTreeScrollContainer();
  if (selected && box) {
    const row = selected.getBoundingClientRect(), view = box.getBoundingClientRect();
    if (row.top < view.top || row.bottom > view.bottom) selected.scrollIntoView({ block: "center" });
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
  // With or without "./": the tree's paths have it, a review's pages (Next/Previous) and links don't.
  const currentPathNorm = stripLeadingDotSlash(current);
  const targetPathNorm = stripLeadingDotSlash(target);
  if (!currentPathNorm || !targetPathNorm) return false;
  return currentPathNorm === targetPathNorm || currentPathNorm.startsWith(`${targetPathNorm}/`);
}

// `reveal: false` marks the selection without opening its folders: the tree filter's own renders,
// which must neither show nor save folders the user did not open.
function applyNavSelection({ reveal = true } = {}) {
  const current = normalizeNavPath(getCurrentPath());

  document.querySelectorAll(".file-link.selected, .folder-toggle.selected, .nav-shortcut.selected").forEach((el) => {
    el.classList.remove("selected");
  });

  // A shortcut is selected while its address (data-address, or a file's data-path) is the page shown.
  document.querySelectorAll(".nav-shortcut").forEach((el) => {
    const kind = (el.dataset.navKind || "").toLowerCase();
    const target = normalizeNavPath(el.dataset.address || el.dataset.path || "");
    const isSelected = kind === "home" ? !current : !!target && !!current && Address.same(current, target);
    el.classList.toggle("selected", isSelected);
  });

  document.querySelectorAll(".folder-toggle[data-path]").forEach((el) => {
    if (pathMatchesNavTarget(current, el.dataset.path || "")) {
      el.classList.add("selected");
    }
  });

  // The open file, whether its path came with "./" (the tree) or without (a review's Next/Previous).
  const currentFile = stripLeadingDotSlash(current);
  document.querySelectorAll(".file-link[data-path]").forEach((el) => {
    if (currentFile && stripLeadingDotSlash(el.dataset.path || "") === currentFile) {
      el.classList.add("selected");
    }
  });
  // Whatever the user opened stays in sight: its folders open, wherever it was opened from (a deep
  // link, a link in a document, back/forward). Not the landing page, which opens by itself: on a
  // first visit every folder stays collapsed.
  if (!reveal) return;
  // A page in the other tab's tree switches to that tab, then shows it there.
  const holder = treeTabs?.tabHolding(currentTree, current);
  if (holder && treeTabs.set(holder, { quiet: true })) { renderTreeRoot({ reveal: true }); return; }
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

// Renders currentTree into #tree: as it is, or, while the filter is active, only what matches.
function renderTreeRoot({ reveal = true } = {}) {
  const root = document.getElementById("tree");
  if (!root) return;
  const filtering = treeFilterActive();
  statusTest = statusFilter ? statusFilter.tester(treeFilter.status) : () => true;
  treeTabs?.render(document.getElementById("treeTabs"), currentTree);
  renderTreeFilterStatus();
  const nodes = filtering ? filterTreeNodes(tabTree()) : tabTree();
  root.innerHTML = "";
  for (const item of nodes) root.appendChild(renderTreeNode(item, ""));
  const count = document.getElementById("treeFilterCount");
  if (count) {
    const n = filtering ? countTreeFiles(nodes) : 0;
    count.hidden = !filtering;
    count.textContent = n ? `${n} match${n === 1 ? "" : "es"}` : "No matches";
  }
  applyNavSelection({ reveal: !filtering && reveal });
  renderingTree = true;
  try { updateTreeReviewIcons(); } finally { renderingTree = false; }
  // Keep the selected file/plan visible after auto-refresh by expanding its ancestor folders in
  // the rebuilt tree (not while filtering: that would save the filter's open folders as the user's).
  if (!filtering && reveal) revealSelectedTreePath();
}

function treeFileMatches(file) {
  if (treeFilter.type && file.type !== treeFilter.type) return false;
  if (treeFilter.status && !statusTest(file.path)) return false;
  if (!treeFilter.text) return true;
  const q = treeFilter.text.toLowerCase();
  return [file.title, file.label, file.path].some((v) => String(v || "").toLowerCase().includes(q));
}

// The matching files and the folders that lead to them. With no type or status chosen, a folder
// whose own name matches keeps everything inside it.
function filterTreeNodes(nodes) {
  const out = [];
  for (const node of nodes || []) {
    const nameMatch = !treeFilter.type && !treeFilter.status && treeFilter.text && String(node.label || node.name || "").toLowerCase().includes(treeFilter.text.toLowerCase());
    if (nameMatch) { out.push(node); continue; }
    const files = (node.files || []).filter(treeFileMatches);
    const folders = filterTreeNodes(node.folders || []);
    if (files.length || folders.length) out.push({ ...node, files, folders });
  }
  return out;
}

function countTreeFiles(nodes) {
  return (nodes || []).reduce((n, node) => n + (node.files || []).length + countTreeFiles(node.folders), 0);
}

// The type list offers only the types present in this project, with their icons and counts. It is
// a small list box rather than a <select>, so its icons sit in a fixed-width column like the tree's.
function treeTypeRow(icon, label, count) {
  const row = el("span", { class: "tree-type-row" });
  const slot = el("span", { class: "tree-type-icon", text: icon || "" });
  slot.setAttribute("aria-hidden", "true");
  row.append(slot, el("span", { class: "tree-type-label", text: label }));
  if (count != null) row.append(el("span", { class: "tree-type-count", text: String(count) }));
  return row;
}

function renderTreeFilterTypes() {
  const picker = document.getElementById("treeFilterType");
  const button = document.getElementById("treeFilterTypeButton");
  const list = document.getElementById("treeFilterTypeList");
  if (!picker || !button || !list) return;
  if (treeFilter.type && !currentTreeTypes.some((t) => t.type === treeFilter.type)) treeFilter.type = "";
  const options = [{ type: "", label: "All types", icon: "", count: null },
    ...currentTreeTypes.map((t) => ({ type: t.type, label: t.type.replace(/-/g, " "), icon: t.icon, count: t.count }))];
  list.innerHTML = "";
  for (const o of options) {
    const item = el("li", { class: "tree-type-option", role: "option", tabindex: "-1", "data-type": o.type, "aria-selected": String(o.type === treeFilter.type) });
    item.appendChild(treeTypeRow(o.icon, o.label, o.count));
    list.appendChild(item);
  }
  const current = options.find((o) => o.type === treeFilter.type) || options[0];
  button.innerHTML = "";
  button.append(treeTypeRow(current.icon, current.label, current.count), el("span", { class: "tree-type-caret", text: "▾" }));
  picker.hidden = !currentTreeTypes.length;
}

// The status list: the statuses that apply now, with their counts among the tree's files. A status
// chosen that no longer applies (the review closed, the plan cleared) is dropped.
function renderTreeFilterStatus() {
  const select = document.getElementById("treeFilterStatus");
  if (!select || !statusFilter) return;
  const offered = statusFilter.render(select, treeFilePaths(tabTree()), treeFilter.status);
  if (!offered) queueMicrotask(() => setTreeFilter({ status: "" }));
}

function treeFilePaths(nodes) {
  return (nodes || []).flatMap((node) => [...(node.files || []).map((f) => f.path), ...treeFilePaths(node.folders)]);
}

function closeTreeTypeList({ focusButton = false } = {}) {
  const button = document.getElementById("treeFilterTypeButton");
  const list = document.getElementById("treeFilterTypeList");
  if (!list || list.hidden) return;
  list.hidden = true;
  button?.setAttribute("aria-expanded", "false");
  if (focusButton) button?.focus();
}

function openTreeTypeList() {
  const button = document.getElementById("treeFilterTypeButton");
  const list = document.getElementById("treeFilterTypeList");
  if (!list) return;
  list.hidden = false;
  button?.setAttribute("aria-expanded", "true");
  (list.querySelector('[aria-selected="true"]') || list.firstElementChild)?.focus();
}

function chooseTreeType(type) {
  setTreeFilter({ type });
  renderTreeFilterTypes();
  closeTreeTypeList({ focusButton: true });
}

function initTreeTypePicker() {
  const button = document.getElementById("treeFilterTypeButton");
  const list = document.getElementById("treeFilterTypeList");
  if (!button || !list) return;
  button.addEventListener("click", () => (list.hidden ? openTreeTypeList() : closeTreeTypeList()));
  button.addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openTreeTypeList(); }
  });
  list.addEventListener("click", (e) => {
    const item = e.target.closest(".tree-type-option");
    if (item) chooseTreeType(item.dataset.type);
  });
  list.addEventListener("keydown", (e) => {
    const items = [...list.querySelectorAll(".tree-type-option")];
    const at = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(at + 1, items.length - 1)]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[Math.max(at - 1, 0)]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (at >= 0) chooseTreeType(items[at].dataset.type); }
    else if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); closeTreeTypeList({ focusButton: e.key === "Escape" }); }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#treeFilterType")) closeTreeTypeList();
  });
}

function setTreeFilter(changes) {
  Object.assign(treeFilter, changes);
  const clear = document.getElementById("treeFilterClear");
  if (clear) clear.hidden = !treeFilterActive();
  // Changing or clearing the filter shows the user's own folders as they were: nothing is revealed.
  renderTreeRoot({ reveal: false });
}

let treeFilterTimer = null;
function initTreeFilter() {
  const input = document.getElementById("treeFilterText");
  const clear = document.getElementById("treeFilterClear");
  if (!input || input.dataset.bound) return;
  input.dataset.bound = "1";
  initTreeTypePicker();
  const statusSelect = document.getElementById("treeFilterStatus");
  statusSelect?.addEventListener("change", () => setTreeFilter({ status: statusSelect.value }));
  const reset = () => {
    input.value = "";
    setTreeFilter({ text: "", type: "", status: "" });
    renderTreeFilterTypes();
    renderTreeFilterStatus();
  };
  input.addEventListener("input", () => {
    clearTimeout(treeFilterTimer);
    treeFilterTimer = setTimeout(() => setTreeFilter({ text: input.value.trim() }), 120);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { reset(); input.blur(); return; }
    if (e.key === "Enter" || e.key === "ArrowDown") {
      const first = document.querySelector("#tree a.file-link");
      if (!first) return;
      e.preventDefault();
      first.focus();
      if (e.key === "Enter") first.click();
    }
  });
  clear?.addEventListener("click", () => { reset(); input.focus(); });
  // "/" anywhere outside a text field jumps to the filter.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName || ""))) return;
    e.preventDefault();
    input.focus();
    input.select();
  });
}

function renderTreeNode(node, parentId) {
  const wrap = el("div", { "data-review-folder-row": "1", "data-folder-path": node.path || "" });
  if (node.leaf_file && (node.files || []).length === 1 && !(node.folders || []).length) {
    return renderFileLink(node.files[0]);
  }
  if (node.name === "_files") {
    // Render as a collapsible "Files" folder so collapse-all works.
    return renderTreeNode({ name: "_files_bucket", label: "Files", folders: [], files: node.files || [] }, parentId);
  }

  const nodeId = parentId ? `${parentId}/${node.name}` : node.name;
  // While filtering, every folder shown is open; the user's own open folders are kept aside.
  const isCollapsed = treeFilterActive() ? false : !loadExpandedSet().has(nodeId);

  // Prototype app folders: path === "plans/<plan>/prototypes/ui.<name>"
  const isProtoApp = node.path && node.path.includes("/prototypes/") && node.name.startsWith("ui.");

  const header = el("div", { class: "folder folder-toggle", "data-node-id": nodeId });
  if (node.path) header.dataset.path = node.path;
  const chevron = el("span", { class: "chevron", text: isCollapsed ? "▸" : "▾" });
  const label = el("span", { class: "folder-label", text: node.label || node.name });
  header.appendChild(chevron);
  // A typed folder shows its type's icon before its name.
  if (node.icon) {
    const icon = el("span", { class: "tree-type-icon", text: node.icon });
    icon.setAttribute("aria-hidden", "true");
    header.appendChild(icon);
    header.title = `${node.label || node.name} (${node.type})`;
  }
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
    if (treeFilterActive()) {
      const open = children.style.display === "none";
      children.style.display = open ? "" : "none";
      chevron.textContent = open ? "▾" : "▸";
      return;
    }
    const set = loadExpandedSet();
    if (set.has(nodeId)) {
      set.delete(nodeId);
      children.style.display = "none";
      chevron.textContent = "▸";
      closedByUser.ids.add(nodeId);
    } else {
      closedByUser.ids.delete(nodeId);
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
    treeNodeClicked("folder", node.path, nodeId);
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

// A file's label, with the filter's text highlighted in it.
function treeFileLabelNode(text) {
  const span = el("span", { class: "file-link-label" });
  const q = treeFilter.text.toLowerCase();
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) { span.textContent = text; return span; }
  span.append(text.slice(0, at), el("mark", { class: "tree-filter-mark", text: text.slice(at, at + q.length) }), text.slice(at + q.length));
  return span;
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
  // Every file row has the icon slot, empty when the file is no concept, so names line up.
  const icon = el("span", { class: "tree-type-icon", text: file.icon || "" });
  icon.setAttribute("aria-hidden", "true");
  // Hovering the type icon says what the type is (its Meta-model description); the name says what the concept is.
  if (file.type) icon.title = `${file.type.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}${file.typeDescription ? `: ${file.typeDescription}` : ""}`;
  link.appendChild(icon);
  // Hovering a concept says what it is: its description, then its name, type, and path.
  if (file.title) link.title = `${file.description ? `${file.description}\n\n` : ""}${file.title} (${file.primary ? "owner of its folder" : file.type}) · ${file.path}`;
  // The entity an entity's folder is named after: listed first in its folder (by the server), in bold.
  if (file.primary) link.classList.add("file-link-primary");
  link.appendChild(treeFileLabelNode(treeFileLabel(file)));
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
    treeNodeClicked("file", file.path);
    loadFile(file.path);
  });
  row.appendChild(link);
  return row;
}

// Refresh the review-status icon on every tree file link from the active
// review session's pages map. Called after loading/saving a review, and
// after a tree rebuild, so the nav reflects the latest saved status without
// needing a full tree re-render. The status filter follows the review too: its statuses and counts,
// and, while a status is chosen, the tree itself (which calls back here, while renderingTree).
let renderingTree = false;
function updateTreeReviewIcons() {
  if (!renderingTree && treeFilter.status) { renderTreeRoot({ reveal: false }); return; }
  if (!renderingTree) renderTreeFilterStatus();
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
    // Every page in the review shows where it stands: its answer, or ○ until it has one.
    const status = pages[path] ? (REVIEW_STATUSES.includes(pages[path].status) ? pages[path].status : "Not reviewed") : null;
    if (status) {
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
  // "Show only review pages": the tree holds just the active review's pages.
  const onlyScope = reviewState.detailOpen && reviewState.activeReviewId && document.getElementById("reviewOnlyScope")?.checked;
  const inReview = (p) => Boolean(pages[stripLeadingDotSlash(p)]);
  document.querySelectorAll("[data-review-file-row]").forEach((row) => {
    row.hidden = (onlyModified && !isChanged(row.dataset.reviewFileRow)) || (onlyScope && !inReview(row.dataset.reviewFileRow));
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
    const anyInReview = !onlyScope || [...row.querySelectorAll(":scope > .folder-children [data-review-file-row]")].some((r) => inReview(r.dataset.reviewFileRow));
    row.hidden = (onlyModified && !anyChanged) || !anyInReview;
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
