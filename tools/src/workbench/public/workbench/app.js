const APP_JS_VERSION = "v11-review-worktree-untangled-2026-09-24";

// Shared modules (services/api-client.js, services/dom.js, services/router.js) — real ES
// modules loaded via dynamic import() since this file is a classic script (see those modules'
// own header comments for why). Assigned once, awaited at the very top of init() before
// anything that calls them runs; every extracted view module (entity-views.js, …) imports the
// same files directly instead of going through these script-scope bindings, so this indirection
// exists purely for app.js's own ~8000 lines of pre-existing call sites, not as the long-term pattern.
let getJson, putJson, postJson, patchJson, deleteJson, currentUserRequestHeaders, projectApiUrl, projectRawUrl, currentProjectRootParam, loadCurrentUser, saveCurrentUser;
let escapeHtml, el, _formatIsoDate;
// review.js's own reviewState object — updateTreeReviewIcons (a tree-rendering concern that
// stays in this file, injected into review.js as a callback) reads it directly rather than
// through review.js's exported functions, since it has to run on every tree render, not just
// when a review action fires.
let reviewState;
async function loadSharedModules() {
  const api = await import("./services/api-client.js");
  ({ getJson, putJson, postJson, patchJson, deleteJson, currentUserRequestHeaders, projectApiUrl, projectRawUrl, currentProjectRootParam, loadCurrentUser, saveCurrentUser } = api);
  const dom = await import("./services/dom.js");
  ({ escapeHtml, el, formatIsoDate: _formatIsoDate } = dom);
  const router = await import("./services/router.js");
  router.bindRouter({ get: () => currentPath, set: (path) => { currentPath = path; } });
}

// Component/view plugin contracts (which module loads, what it needs from this app shell, what
// it hands back) now live in services/plugins.js — the client-side counterpart to
// server/plugins.ts's per-group Ctx contracts. loadComponentModules()/loadViewModules() build the
// one `shell` object each plugin's contract reads from (this file's own callback functions —
// hideAppHost, setAssistContext, …, plain function declarations so they're hoisted/available
// regardless of call order) and write each plugin's returned bindings back onto this file's own
// script-scope `let`s — same net effect as the inline code this replaced, just with each module's
// dependency shape declared once, centrally, instead of spread across this function's body.
async function loadComponentModules() {
  const { loadComponentPlugins } = await import("./services/plugins.js");
  const shell = { setRightTab, initRightTabs, loadFile };
  await loadComponentPlugins(shell);
  ({ setAssistContext, initAiAssist, initCurrentUser, setSystemTabRecord, loadSystemInfo, initThemeToggle,
     initNavToggle, initPanelControls, bindKnownObjectLinks, renderMermaid, loadObject } = shell);
}

async function loadViewModules() {
  const { loadViewPlugins } = await import("./services/plugins.js");
  const shell = {
    hideAppHost, setAssistContext, setSystemTabRecord, clearTracePanel, loadFileDetails, applyNavSelection, renderBreadcrumb,
    persistCurrentView, syncBrowserHistory, setDocTabState, loadFile, loadHome, loadPrototype,
    bindWorkbenchFileLinks, normalizeNavPath, updateTreeReviewIcons,
    projectApiUrl: (p) => projectApiUrl(p),
    getReviewState: () => reviewState, loadPageReviewIntoForm: (...a) => loadPageReviewIntoForm(...a),
    getAppFrameContext: () => ({ appBaseUrl, appCurrentRoute, loadApp }),
  };
  await loadViewPlugins(shell);
  ({
    loadEntityDataView, loadUseCaseRunView, loadRolesView, loadNotesView, loadTypesView, loadTagsView, loadGraphView,
    annotationState, fetchAnnotations, renderAnnotationsForPage, scheduleAnnotationsRender, handleAppPositions,
    focusAnnotation, openAnnotationContext, openAnnotationEditor, annotationPagePath, loadAnnotationsView, getAnnotationApi, initAnnotations,
    fetchReviewList, renderReviewPickerHeader, initReviewPickerHeader, showActiveReview, hideActiveReview, loadPageReviewIntoForm,
    updatePageReviewNav, savePageReview, openReview, deleteReview, editReview, setReviewLifecycleStatus, showReviewCreateForm,
    initReviewWidgets, restoreActiveReviewFromStorage, reviewState,
    initWorkTreeFolders, toggleWorkTreeFolder, openWorkTreeItemDetail,
  } = shell);
}

let currentPath = null;
const _changedFiles = new Set();
let activePlanImpactedFiles = new Set();
let activePlanImpactStatuses = new Map();
let activePlanImpactDetails = new Map();
// Page name -> project-relative screenshot path (from projectStatus.ui.screenshots).
// Fetched lazily by renderPanelInventory; read by the UI catalog page view (draw()).
let _pageScreenshots = {};
let _pageScreenshotsLoaded = false;
const TREE_VIEWPORT_KEY = "mde-workbench:tree-viewport";
const CURRENT_VIEW_KEY = "mde-workbench:current-view";
const ACTIVE_MENU_KEY = "mde-workbench:active-menu";
const MENU_VIEW_KEY_PREFIX = "mde-workbench:menu-view";
// Theme toggle — extracted to components/theme.js. Dynamically imported and bound once in
// init() (see loadComponentModules()).
let initThemeToggle = () => {};

// Guards the init/rebuild race: the first SSE "rebuilt" event arrives while
// init is already loading the tree and current view.
let workbenchInitialized = false;
// Serialize tree/view refreshes so manual refresh, SSE rebuilds, and startup
// do not overlap and leave the center panel half-updated.
let uiRefreshPromise = null;
let uiRefreshQueued = false;
// Set when a plan status.md changes; consumed on the next `rebuilt` to decide
// whether the dashboard (plan-state driven) needs a reload. Other file saves
// leave it false so the dashboard isn't reloaded on every edit.
let _dashboardReloadPending = false;
let currentTree = [];
let currentTreeViews = {};  // {folder path (normalized, e.g. "specs/requirements"): view file path}, from /api/tree's "views"
let currentDefaultFile = "";  // settings.ui.defaultFile, from /api/tree's "defaultFile"
let activeMenu = (() => {
  try {
    return localStorage.getItem(activeMenuStorageKey()) || document.querySelector(".menu-option.active")?.dataset.menuId || "knowledge";
  } catch (_) {
    return document.querySelector(".menu-option.active")?.dataset.menuId || "knowledge";
  }
})();

function setIndexStatus({ version = null, indexing = false, error = false } = {}) {
  const el = document.getElementById("indexStatus");
  if (!el) return;
  const text = el.querySelector(".index-status-text");
  el.classList.toggle("indexing", !!indexing);
  el.classList.toggle("error", !!error);
  if (text) {
    if (error) text.textContent = "index error";
    else if (version !== null && version !== undefined) text.textContent = `v${version}`;
    else if (indexing) text.textContent = "indexing";
  }
}

function getTreeScrollContainer() {
  return document.querySelector(".left-scroll-section") || document.getElementById("tree");
}

function captureTreeViewport() {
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

function persistCurrentView(path = currentPath) {
  const normalized = normalizeNavPath(path);
  try {
    sessionStorage.setItem(currentViewStorageKey(), normalized);
    sessionStorage.setItem(menuViewStorageKey(activeMenu), normalized);
  } catch (_) {
    // ignore storage failures
  }
}

function clearStoredCurrentView() {
  try {
    sessionStorage.removeItem(currentViewStorageKey());
  } catch (_) {
    // ignore storage failures
  }
}

function currentHistoryViewPath() {
  const state = window.history && window.history.state;
  if (!state || !state.workbenchView) return null;
  return normalizeNavPath(state.path || "");
}

function currentUrlViewPath() {
  try {
    const url = new URL(window.location.href);
    return normalizeNavPath(url.searchParams.get("path") || "");
  } catch (_) {
    return "";
  }
}

function urlForViewPath(path) {
  try {
    const url = new URL(window.location.href);
    const normalized = normalizeNavPath(path);
    if (normalized) url.searchParams.set("path", normalized);
    else url.searchParams.delete("path");
    return `${url.pathname}${url.search}${url.hash}`;
  } catch (_) {
    return window.location.href;
  }
}

function syncBrowserHistory(path = currentPath, mode = "push") {
  if (!window.history || mode === "none") return;
  const normalized = normalizeNavPath(path);
  const nextState = { workbenchView: true, path: normalized };
  const current = currentHistoryViewPath();
  if (mode === "push" && current === normalized) return;
  const nextUrl = urlForViewPath(normalized);
  if (mode === "replace") {
    window.history.replaceState(nextState, "", nextUrl);
  } else {
    window.history.pushState(nextState, "", nextUrl);
  }
}

function loadStoredCurrentView() {
  try {
    return normalizeNavPath(sessionStorage.getItem(currentViewStorageKey()) || "");
  } catch (_) {
    return "";
  }
}

function projectStorageScope() {
  const root = document.body ? (document.body.dataset.projectRoot || "") : "";
  return root || window.location.pathname || "default";
}

function activeMenuStorageKey() {
  return `${ACTIVE_MENU_KEY}:${projectStorageScope()}`;
}

function currentViewStorageKey() {
  return `${CURRENT_VIEW_KEY}:${projectStorageScope()}`;
}

function treeViewportStorageKey() {
  return `${TREE_VIEWPORT_KEY}:${projectStorageScope()}:${activeMenu || "default"}`;
}

async function restoreOrReloadCurrentView(historyMode = "replace", { reloadDashboard = true } = {}) {
  const normalized = normalizeNavPath(currentPath);
  if (!normalized) {
    if (reloadDashboard) {
      await loadHome({ historyMode });
    } else {
      // SSE rebuilds happen after ordinary file saves — keep the current view's
      // DOM stable instead of reloading it on every rebuild.
      applyNavSelection();
    }
    return;
  }
  try {
    await reloadCurrentView({ historyMode });
  } catch (err) {
    // A transient failure here (a slow/failed backend call — e.g. a git-backed file-details
    // lookup, best-effort by design) must NOT fall back to restoreCurrentView(): that function
    // re-reads the URL's ?path= / sessionStorage, which can hold a stale target left over from
    // an earlier, unrelated navigation (a bookmark, a page opened days ago) that has nothing to
    // do with what's actually on screen right now. Retrying the SAME page currentPath already
    // points at is the correct recovery — this runs on every SSE rebuild tick, so a real,
    // still-broken page fails visibly and repeatedly instead of silently teleporting the user
    // back to an unrelated stale page each time.
    console.warn("[workbench] restoreOrReloadCurrentView: reload failed, staying on", normalized, err);
  }
}

async function refreshWorkbenchView({ reloadDashboard = true } = {}) {
  if (uiRefreshPromise) {
    uiRefreshQueued = true;
    return uiRefreshPromise;
  }
  uiRefreshPromise = (async () => {
    try {
      await loadTree();
      await restoreOrReloadCurrentView("replace", { reloadDashboard });
    } finally {
      uiRefreshPromise = null;
      if (uiRefreshQueued) {
        uiRefreshQueued = false;
        await refreshWorkbenchView({ reloadDashboard });
      }
    }
  })();
  return uiRefreshPromise;
}


function _showChanges() {
  const section = document.getElementById("changes-section");
  const list = document.getElementById("changesList");
  if (!section || !list) return;
  // Set iteration order is insertion order; reverse so the most recently
  // changed file is at the top and earlier ones are pushed down.
  list.innerHTML = [..._changedFiles].reverse().map((p) => {
    const status = impactStatusForPath(p);
    const detail = impactDetailForPath(p);
    const impacted = Boolean(status);
    const cls = impacted ? `changes-item changes-item-impacted changes-item-${status}` : "changes-item";
    const badge = impacted ? `<span class="changes-impact-badge changes-impact-badge-${status}">${escapeHtml(impactStatusLabel(status))}</span>` : "";
    const summary = impactChangeSummary(detail);
    const change = summary ? `<span class="plan-impact-change">${escapeHtml(summary)}</span>` : "";
    return `<li class="${cls}"><span class="changes-path">${escapeHtml(p)}</span>${badge}${change}</li>`;
  }).join("");
  section.hidden = false;
}

function _clearChanges() {
  _changedFiles.clear();
  const section = document.getElementById("changes-section");
  if (section) section.hidden = true;
}

function connectSSE() {
  const es = new EventSource(projectApiUrl("/api/events"));
  es.onmessage = async (e) => {
    let d;
    try { d = JSON.parse(e.data); }
    catch (err) { console.error("[workbench] SSE: bad json", e.data, err); return; }
    if (d.type === "changed") {
      setIndexStatus({ indexing: true });
      // Re-adding an existing Set entry doesn't move it — delete first so a
      // file changed again is bumped back to "most recent" instead of
      // staying pinned at its original position.
      _changedFiles.delete(d.path);
      _changedFiles.add(d.path);
      _showChanges();
      refreshPrPackageSummary();
      // The dashboard reflects plan state, which only changes when a plan's
      // status.md is (re)written — so only a status.md change warrants a
      // dashboard reload. Other file saves (specs, source, docs) rebuild the
      // index but must NOT reload the dashboard on every keystroke-save.
      if (/(^|\/)plans\/[^/]+\/status\.md$/.test(String(d.path || ""))) {
        _dashboardReloadPending = true;
      }
      // Re-render the OPEN guide panel when it's the onboarding or STATUS view (their
      // plan/next may change) whenever goal.md, the live run-status file, or any plan
      // status.md changes. The SETUP and RUN panels manage their own state — never
      // clobber them (that yanked the user off the form / the live monitor).
      const p = String(d.path || "");
      if (/(^|\/)plans\/(goal\.md|goal-run-status\.json)$/.test(p)
          || /(^|\/)plans\/[^/]+\/status\.md$/.test(p)) {
        if (_guidePanelOpen && (_guideView === "onboarding" || _guideView === "status")) openGuidePanel();
      }
    } else if (d.type === "rebuilt") {
      setIndexStatus({ version: d.version, indexing: false });
      if (d.initial && !workbenchInitialized) {
        return;
      }
      // A Guide sub-panel (onboarding / setup) owns #doc but is NOT a navPath — so
      // restoreOrReloadCurrentView would yank the user back to their previous file.
      // While a Guide panel is open, keep it rather than restoring.
      if (_guidePanelOpen) {
        _dashboardReloadPending = false;
        return;
      }
      // Reload the dashboard only when a status.md changed since the last
      // rebuild AND the dashboard is the current view. Every other rebuild
      // keeps the dashboard DOM stable (reloadDashboard:false) — no flashing
      // "Loading dashboard" on ordinary saves.
      const onDashboard = !normalizeNavPath(currentPath);
      const reloadDashboard = onDashboard && _dashboardReloadPending;
      _dashboardReloadPending = false;
      await refreshWorkbenchView({ reloadDashboard });
    } else if (d.type === "tree-ready") {
      setIndexStatus({ version: d.version, indexing: true });
    } else if (d.type === "rebuild-error") {
      setIndexStatus({ error: true, indexing: false });
    }
  };
  es.onerror = (err) => {
    console.warn("[workbench] SSE: error, reconnecting in 5s", err);
    es.close();
    setTimeout(connectSSE, 5000);
  };
}

// Current user/role, and getJson/putJson/postJson: now provided by services/api-client.js,
// loaded once in init() via loadSharedModules() (see top of file) — kept here as a comment
// pointer since so much of this file's history references "the current-user concept added for
// entity-views.js" and callers below still just say getJson()/putJson()/postJson().

// "Execute Here" agent launcher ({{agent:panel}} in views/work.md): the AI
// agent is invoked only through its own CLI (claude/codex), never through
// the Workbench's own /api/* surface — that surface exists for the
// Workbench's browser frontend, not to mediate an agent run. Clicking
// Launch makes exactly one POST to /api/agent/launch, whose entire job is
// opening a real terminal window running the CLI; the Workbench takes no
// further part once that window exists — no streamed output, no run status,
// nothing to reconcile on reload, because the Workbench never has that
// information to begin with. The panel only exists in the DOM while the
// Work view's {{agent:panel}} block is the current page — this function is
// a safe no-op when it isn't (elements simply absent).
async function launchAgentPanel() {
  const select = document.getElementById("agentPanelSelect");
  const promptEl = document.getElementById("agentPanelPrompt");
  const status = document.getElementById("agentPanelStatus");
  const prompt = (promptEl?.value || "").trim();
  if (!prompt) return;
  if (status) { status.hidden = false; status.textContent = "Opening terminal…"; }
  try {
    await postJson("/api/agent/launch", { agent: select?.value || "claude", prompt });
    if (status) status.textContent = "Opened in a new terminal window.";
  } catch (err) {
    if (status) status.textContent = `Failed to open terminal: ${err}`;
  }
}

// {{agent:panel}} is re-injected fresh into #doc on every loadFile render (it
// is server-rendered markup, not a persistent DOM node), so its Launch
// button needs a click listener rebound each time — same pattern as
// bindWorkbenchFileLinks/bindKnownObjectLinks for the same reason.
function bindAgentPanel(root) {
  const runBtn = root.querySelector("#agentPanelRun");
  if (!runBtn) return;
  runBtn.addEventListener("click", launchAgentPanel);
}

// currentProjectRootParam/projectApiUrl/projectRawUrl: now provided by services/api-client.js.

// Screenshot HTML for a page (by name), or "" when none is available.
function pageScreenshotHtml(pageName) {
  const key = String(pageName || "").replace(/\.md$/, "").trim();
  const rel = _pageScreenshots && _pageScreenshots[key];
  if (!rel) return "";
  const url = projectRawUrl(rel);
  return `<figure class="pi-screenshot">
    <a href="${url}" target="_blank" rel="noopener">
      <img src="${url}" alt="Screenshot of ${escapeHtml(key)}" loading="lazy">
    </a>
  </figure>`;
}

// el(): now provided by services/dom.js.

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
  const hasExistingTree = !!(root && root.children.length);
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
    const params = new URLSearchParams({ menu: activeMenu });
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
  activePlanImpactedFiles = new Set((Array.isArray(payload.activePlanImpactedFiles) ? payload.activePlanImpactedFiles : []).map(normalizeNavPath));
  activePlanImpactStatuses = new Map(Object.entries((payload && payload.activePlanImpactStatuses) || {}).map(([path, status]) => [normalizeNavPath(path), normalizeImpactStatus(status)]));
  activePlanImpactDetails = new Map(Object.entries((payload && payload.activePlanImpactDetails) || {}).map(([path, detail]) => [normalizeNavPath(path), normalizeImpactDetail(detail)]));
  if (_changedFiles.size) _showChanges();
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
  // On first load collapse everything. On reloads, preserve only the user's
  // existing collapsed choices for nodes that still exist; do not auto-collapse
  // newly introduced nodes during refresh.
  const allIds = collectNodeIds(tree, "");
  const hasStoredState = (() => { try { return localStorage.getItem(collapseKey()) !== null; } catch(_){return false;} })();
  if (!hasStoredState) {
    saveCollapsedSet(new Set(allIds));
  } else {
    const current = loadCollapsedSet();
    const updated = new Set([...current].filter((id) => allIds.has(id)));
    saveCollapsedSet(updated);
  }

  if (root) root.innerHTML = "";
  for (const item of tree) root && root.appendChild(renderTreeNode(item, ""));
  applyNavSelection();
  updateTreeReviewIcons();
  // Keep the selected file/plan visible after auto-refresh by expanding its
  // ancestor folders in the rebuilt tree.
  revealSelectedTreePath();
  requestAnimationFrame(() => {
    restoreTreeViewport(viewport);
    saveTreeViewport(viewport);
  });
}

const COLLAPSE_KEY = "mde-workbench:tree-collapsed";

function collapseKey() {
  return `${COLLAPSE_KEY}:${activeMenu || "default"}`;
}

function expandAll() {
  saveCollapsedSet(new Set());
  document.querySelectorAll(".folder-children").forEach(el => el.style.display = "");
  document.querySelectorAll(".chevron").forEach(el => el.textContent = "▾");
}

function collapseAll() {
  const set = new Set();
  document.querySelectorAll(".folder-toggle[data-node-id]").forEach(el => set.add(el.dataset.nodeId));
  saveCollapsedSet(set);
  document.querySelectorAll(".folder-children").forEach(el => el.style.display = "none");
  document.querySelectorAll(".chevron").forEach(el => el.textContent = "▸");
}

function loadCollapsedSet() {
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY);
    const menuRaw = localStorage.getItem(collapseKey());
    if (menuRaw) return new Set(JSON.parse(menuRaw));
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch (_) {
    return new Set();
  }
}

function saveCollapsedSet(set) {
  try {
    localStorage.setItem(collapseKey(), JSON.stringify([...set]));
  } catch (_) { /* ignore */ }
}

function collapseImmediateChildFolders(children, collapsedSet) {
  if (!(children instanceof HTMLElement)) return;
  for (const item of Array.from(children.children)) {
    const header = item.firstElementChild;
    if (!(header instanceof HTMLElement) || !header.classList.contains("folder-toggle")) continue;
    const childNodeId = header.dataset.nodeId || "";
    if (childNodeId) collapsedSet.add(childNodeId);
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
  const collapsed = loadCollapsedSet();
  let changed = false;
  document.querySelectorAll(".folder-toggle.selected[data-node-id]").forEach((header) => {
    const children = header.nextElementSibling;
    if (!(children instanceof HTMLElement)) return;
    children.style.display = "";
    const chevron = header.querySelector(".chevron");
    if (chevron) chevron.textContent = "▾";
    const nodeId = header.dataset.nodeId || "";
    if (nodeId && collapsed.delete(nodeId)) {
      changed = true;
    }
  });
  if (changed) {
    saveCollapsedSet(collapsed);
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
  const current = normalizeNavPath(currentPath);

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
}

function firstFilePathFromTree(nodes) {
  for (const node of nodes || []) {
    const files = Array.isArray(node.files) ? node.files : [];
    if (files.length && files[0]?.path) return normalizeNavPath(files[0].path);
    const nested = firstFilePathFromTree(node.folders || []);
    if (nested) return nested;
  }
  return "";
}

async function restoreMenuView(menuId, historyMode = "replace") {
  _guidePanelOpen = false; _guideView = null;   // switching menu view → no Guide panel
  const stored = loadStoredMenuView(menuId);
  if (stored) {
    currentPath = stored;
    try {
      await reloadCurrentView({ historyMode });
      return;
    } catch (err) {
      console.warn("[workbench] restoreMenuView: stored view failed", menuId, stored, err);
    }
  }
  const firstPath = menuId === "knowledge" ? "" : firstFilePathFromTree(currentTree);
  if (firstPath) {
    await loadFile(firstPath, { historyMode });
  } else {
    await loadHome({ historyMode });
  }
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
  const collapsed = loadCollapsedSet();
  const isCollapsed = collapsed.has(nodeId);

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
    const set = loadCollapsedSet();
    if (set.has(nodeId)) {
      set.delete(nodeId);
      children.style.display = "";
      collapseImmediateChildFolders(children, set);
      chevron.textContent = "▾";
    } else {
      set.add(nodeId);
      children.style.display = "none";
      chevron.textContent = "▸";
    }
    saveCollapsedSet(set);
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
  const viewPath = node.path ? currentTreeViews[stripLeadingDotSlash(node.path)] : undefined;
  header.addEventListener("click", () => {
    toggleCollapse();
    if (viewPath) loadFile(viewPath);
  });
  if (viewPath) {
    header.classList.add("folder-has-view");
    header.title = `Click for the ${node.label} overview`;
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
  const isChanged = (path) => Boolean(pages[path]?.changed) || changedFiles.has(path);

  document.querySelectorAll("[data-review-path]").forEach((icon) => {
    const path = icon.dataset.reviewPath;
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

// Per-file traceability, computed live from the files themselves — no
// generated manifest involved. "Derives from" is this file's own outgoing
// markdown [text](href) links to other spec/design files; "Referenced by"
// (rendered separately, see loadReferencedBy) is the reverse direction.
// Both come from /api/references, backed by self.markdown_links built while
// walking the project tree.
const _docTabState = {
  path: null,     // current file path
  hasTrace: false, // right trace panel visible only when true
};
// Setter for view modules that need to reset _docTabState without owning it directly (e.g.
// views/roles-notes-view.js) — merges the given fields onto the existing object rather than
// replacing it, so any field a caller doesn't mention (like hasTrace) is left alone.
function setDocTabState(fields) { Object.assign(_docTabState, fields); }

function clearTracePanel() {
  const traceSection = document.getElementById("trace-section");
  const tracePanel = document.getElementById("tracePanel");
  if (traceSection) traceSection.hidden = true;
  if (tracePanel) tracePanel.innerHTML = "";
}

// Renders "Derives from" (this file's own outgoing [text](href) links)
// directly into targetNode, which is ALREADY the <ul> living under the
// Details tab's "Relationships" > "Derives from" sub-heading (see
// loadFileDetails) -- no heading/wrapper of its own, just the <li> items,
// since the heading now lives in the caller's markup.
async function _renderFileTrace(path, targetNode) {
  const doc = targetNode || document.getElementById("tracePanel");
  if (!doc) return;
  doc.innerHTML = `<li class="details-empty">Loading…</li>`;
  let data;
  try {
    data = await getJson(`/api/references?path=${encodeURIComponent(path)}`);
  } catch (err) {
    doc.innerHTML = `<li class="details-empty">Trace unavailable: ${escapeHtml(String(err))}</li>`;
    return;
  }
  const derivesFrom = data.derivesFrom || [];
  doc.innerHTML = derivesFrom.length
    ? derivesFrom.map((r) => `<li><a href="#" class="trace-artifact-link" data-workbench-file="${escapeHtml(r.path)}">${escapeHtml(r.title || r.path)}</a></li>`).join("")
    : `<li class="details-empty">No outgoing links to other spec/design files.</li>`;
  bindWorkbenchFileLinks(doc);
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

async function loadFileDetails(path, options = {}) {
  const panel = document.getElementById("detailsPanel");
  if (!panel) return;
  const token = ++_detailsRenderToken;
  _rescueDetailsPersistentNodes();
  if (!path) {
    if (token !== _detailsRenderToken) return;
    panel.innerHTML = `<p class="empty-state">Select a file to see its details.</p>`;
    _detailsLoadedForPath = null;
    return;
  }
  if (!options.force && path === _detailsLoadedForPath) return;
  _detailsLoadedForPath = path;
  // Don't wipe the panel to "Loading details…" immediately — /api/file-details is a local disk
  // read and normally resolves well under this delay, so showing the placeholder unconditionally
  // just flashes it on every navigation (most visibly on a page refresh, where this fires right
  // after init() restores the current path) for no benefit. Only show it if the fetch is
  // genuinely slow; a fast response never displays it at all. The token check inside the timeout
  // callback guards against a newer loadFileDetails() call having already superseded this one.
  const loadingTimer = setTimeout(() => {
    if (token === _detailsRenderToken) panel.innerHTML = `<p class="empty-state">Loading details…</p>`;
  }, 150);

  let data;
  try {
    data = await getJson(`/api/file-details?path=${encodeURIComponent(path)}`);
    clearTimeout(loadingTimer);
  } catch (err) {
    clearTimeout(loadingTimer);
    if (token !== _detailsRenderToken) return;
    _rescueDetailsPersistentNodes();
    panel.innerHTML = `<p class="empty-state">Details unavailable: ${escapeHtml(String(err))}</p>`;
    return;
  }
  if (token !== _detailsRenderToken) return;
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
  bindWorkbenchFileLinks(panel);
  const hasTrace = path.toLowerCase().endsWith(".md") || path.toLowerCase().endsWith(".markdown");
  if (hasTrace) _renderFileTrace(path, document.getElementById("detailsDerivesFrom"));

  // Annotations ABOVE Review, per instruction -- append order below is the
  // resulting DOM/visual order.
  const reviewSlot = document.getElementById("detailsReviewSlot");
  const pageReviewEl = document.getElementById("pageReview");
  const detailsPageAnnotationsEl = document.getElementById("details-page-annotations-section");
  if (reviewSlot) {
    if (detailsPageAnnotationsEl) reviewSlot.appendChild(detailsPageAnnotationsEl);
    if (pageReviewEl) reviewSlot.appendChild(pageReviewEl);
  }
}


// Renders the doc-toolbar's path display as a breadcrumb trail (Home / App /
// Entities / client) instead of flat path text. A real file path splits on
// "/" with the filename's extension stripped for its own crumb; a synthetic
// view label (e.g. "app/", "plans/<id>/") is shown as a single trailing
// crumb since it isn't a real filesystem path to split. Ancestor segments
// are NOT currently clickable — there is no existing path->tree-node lookup
// to reveal a folder in the left tree from a raw path string (tree views
// are keyed by node label via currentTreeViews, not by path); this can be
// added once such a mapping exists, without changing this function's shape.
function renderBreadcrumb(path) {
  const el = document.getElementById("docBreadcrumb");
  if (!el) return;
  const clean = String(path || "").replace(/\/+$/, "");
  if (!clean) {
    el.innerHTML = "";
    return;
  }
  const parts = clean.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const lastCrumb = last.replace(/\.[a-zA-Z0-9]+$/, "");
  const ancestors = parts.slice(0, -1);
  const crumbs = ancestors.map((seg) => `<span class="breadcrumb-segment">${escapeHtml(seg)}</span>`);
  if (lastCrumb) {
    crumbs.push(`<span class="breadcrumb-segment breadcrumb-current">${escapeHtml(lastCrumb)}</span>`);
  }
  el.innerHTML = crumbs.join(`<span class="breadcrumb-sep" aria-hidden="true">/</span>`);
}

// Simple in-place markdown editing: raw text of the currently loaded file
// (from GET /api/file's "raw" field) plus whether it's a markdown file, so
// the Edit toggle knows whether to show itself and what to put in the
// textarea. Reset on every loadFile navigation, and exited (without saving)
// whenever the user navigates away mid-edit.
let _docEditState = { path: null, raw: "", editable: false, editing: false };

// Bumped at the start of every loadFile() call; each call captures its own token and checks it
// again after the await. Two clicks in quick succession (employee, then skill, before the first
// request has resolved) used to both run to completion in whatever order their network requests
// happened to settle — so a slow FIRST request's error (or stale success) could land and overwrite
// the doc panel AFTER a fast second request had already rendered correctly, leaving the tree
// highlight (set by the second, real load) pointing at one file while the doc panel/toolbar showed
// another. Only the call whose token is still current is allowed to touch the DOM.
let _loadFileToken = 0;

async function loadFile(path, options = {}) {
  // The tree's "roles:" pseudo-leaf (see /api/tree's dynamic-source nodes) has its own real
  // editor view, not a document to render — redirect here rather than in every caller, so
  // clicking it from the tree, a search result, or any other loadFile() call site all land on
  // the same editable form instead of /api/file's raw-JSON fallback for the "roles" type.
  if (path === "roles:") { await loadRolesView(options); return; }
  if (path === "notes:") { await loadNotesView(options); return; }
  const token = ++_loadFileToken;
  _guidePanelOpen = false; _guideView = null;   // navigating away → no Guide panel shown
  setSystemTabRecord(null, null); // leaving entity data (if we were there) — System tab is record-scoped
  exitDocEdit({ discard: true }); // before the await below, not just via hideAppHost() after it
  const historyMode = options.historyMode || "push";
  currentPath = path;
  persistCurrentView();
  syncBrowserHistory(currentPath, historyMode);
  let data;
  try {
    data = await getJson(`/api/file?path=${encodeURIComponent(path)}`);
  } catch (err) {
    if (token !== _loadFileToken) return; // superseded by a later loadFile() while this was in flight
    // A stale/broken path (e.g. an old annotation's pagePath pointing at a file/folder that no
    // longer exists — the server's own path-safety guard 400s a "../" escape, a moved/renamed
    // file 404s) used to leave this uncaught: currentPath/the URL had already been updated above,
    // then the rejection propagated silently out of whatever called loadFile() (a click handler
    // with no catch of its own), so the click looked like it did nothing at all — no error, no
    // content change, the document panel just stayed on whatever it showed before. Show the
    // failure in the doc panel itself instead, the same way this function already does below for
    // other failure paths, so a bad annotation/link is visibly broken rather than silently inert.
    // Also reset the same right-panel/header state the success path below owns (Live/Definition
    // button, trace panel, annotations) — previously left showing the PREVIOUS file's state, since
    // this early return skipped every line that normally clears them.
    hideAppHost();
    const docTitleEl = document.getElementById("docTitle");
    if (docTitleEl) docTitleEl.textContent = "Could not open file";
    const doc = document.getElementById("doc");
    if (doc) doc.innerHTML = `<p class="empty-state">Could not open “${escapeHtml(path)}”: ${escapeHtml(String(err.message || err))}</p>`;
    const liveBtn = document.getElementById("docLiveBtn");
    if (liveBtn) { liveBtn.hidden = true; liveBtn.onclick = null; }
    renderBreadcrumb("");
    _docTabState.path = path;
    _docTabState.hasTrace = false;
    clearTracePanel();
    loadFileDetails(null, { force: true });
    applyNavSelection();
    return;
  }
  if (token !== _loadFileToken) return; // superseded by a later loadFile() while this was in flight
  hideAppHost();  // leaving the App view → hide (not destroy) the live-app iframe
  // Markdown files with a spec-header (icon + type + ID) show it as the
  // page's actual first line, in the toolbar itself, above the path.
  const docTitleEl = document.getElementById("docTitle");
  if (data.hasSpecHeader && data.specHeaderHtml) {
    docTitleEl.innerHTML = data.specHeaderHtml;
  } else {
    docTitleEl.textContent = data.title || path;
  }
  renderBreadcrumb(data.path);
  setAssistContext({ page: "File", path: data.path, artifactType: data.artifactType, artifactName: data.artifactName });
  const doc = document.getElementById("doc");
  doc.innerHTML = data.html;
  bindKnownObjectLinks(doc);
  bindWorkbenchFileLinks(doc);
  bindMarkdownRelativeLinks(doc, path);
  bindAnchorLinks(doc);
  renderDocToc(doc);
  renderMermaid(doc);
  renderPanelInventory(doc, path);
  bindAgentPanel(doc);
  const impactDiff = renderImpactDiffPreview(impactDetailForPath(path), { panel: true });
  if (impactDiff) doc.prepend(impactDiff);

  _docEditState = { path, raw: data.raw || "", editable: data.mode === "markdown", editing: false };
  document.getElementById("docEditToggle").hidden = !_docEditState.editable;

  // [Live] header button (entity -> instance records, use-case -> the runner) — entity and
  // use-case only. Other artifact types now also get the icon/type-badge/metamodel-link header
  // (any frontmatter- or JSON-typed document with a registered viewer — role, page, capability,
  // etc.), but that's a document-formatting concern, separate from whether a "live" counterpart
  // exists to switch to; page's live view is only partially wired and nothing else has one at
  // all, so this stays an explicit allowlist rather than "any type /api/file recognized".
  const liveBtn = document.getElementById("docLiveBtn");
  if (liveBtn) {
    if ((data.artifactType === "entity" || data.artifactType === "use-case") && data.artifactName) {
      liveBtn.hidden = false;
      setDocLiveButtonMode("definition", data.artifactType, data.artifactName, path);
    } else {
      liveBtn.hidden = true;
      liveBtn.onclick = null;
    }
  }

  // Per-file traceability appears in the right panel for any markdown file —
  // computed live from that file's own [text](href) links, both directions.
  _docTabState.path = path;
  clearTracePanel();
  const hasTrace = path.toLowerCase().endsWith(".md") || path.toLowerCase().endsWith(".markdown");
  _docTabState.hasTrace = hasTrace;
  loadFileHistory(path);
  loadFileDetails(path, { force: true });
  applyNavSelection();
}

// [Live] header button: toggles the doc panel between an artifact's DEFINITION (the spec/schema
// document loadFile() just rendered) and its LIVE counterpart (entity -> instance-data grid,
// views/entity-data-view.js; use-case -> the runner, views/use-case-run-view.js). Both view
// modules' own header comments describe reaching them through this function, and
// entity-data-view.js/use-case-run-view.js were already fully built as self-contained "load this
// into #doc" functions (same shape as loadFile) — this was the missing piece actually wiring the
// button to them; see this file's own history for why it was calling an undefined function
// (setDocLiveButtonMode) before this.
function openLiveView(artifactType, artifactName, definitionPath) {
  if (artifactType === "entity") loadEntityDataView(artifactName);
  else if (artifactType === "use-case") loadUseCaseRunView(artifactName);
  setDocLiveButtonMode("live", artifactType, artifactName, definitionPath);
}

function setDocLiveButtonMode(mode, artifactType, artifactName, definitionPath) {
  const liveBtn = document.getElementById("docLiveBtn");
  if (!liveBtn) return;
  if (mode === "live") {
    liveBtn.textContent = "📄 Definition";
    liveBtn.title = "Back to the definition (spec/schema) document";
    liveBtn.onclick = () => loadFile(definitionPath);
  } else {
    liveBtn.textContent = "⚡ Live";
    liveBtn.title = "Open the live version of this artifact";
    liveBtn.onclick = () => openLiveView(artifactType, artifactName, definitionPath);
  }
}

// Swap the rendered #doc article for a raw-text #docEditor textarea. Only
// ever entered for the file currently loaded (loadFile resets/exits this on
// every navigation), so there's no cross-file leakage to guard against here.
function enterDocEdit() {
  if (!_docEditState.editable || _docEditState.editing) return;
  _docEditState.editing = true;
  const editor = document.getElementById("docEditor");
  editor.value = _docEditState.raw;
  editor.hidden = false;
  document.getElementById("doc").hidden = true;
  document.getElementById("docEditToggle").hidden = true;
  document.getElementById("docEditSave").hidden = false;
  document.getElementById("docEditCancel").hidden = false;
  editor.focus();
}

// discard: true drops any unsaved textarea edits (navigating away, or an
// explicit Cancel). Also the safe no-op path when not currently editing —
// loadFile calls this unconditionally on every navigation.
function exitDocEdit({ discard } = {}) {
  if (!_docEditState.editing) return;
  if (!discard) return; // Save calls this only after a successful write
  _docEditState.editing = false;
  document.getElementById("docEditor").hidden = true;
  document.getElementById("doc").hidden = false;
  document.getElementById("docEditToggle").hidden = !_docEditState.editable;
  document.getElementById("docEditSave").hidden = true;
  document.getElementById("docEditCancel").hidden = true;
}

// Overwrites unconditionally — no staleness check against what's on disk
// now vs. when editing started. Simplest behavior for a low-concurrency,
// single-user Workbench session; a concurrent external edit is silently
// lost. Re-renders from the response rather than re-fetching, and updates
// _docEditState.raw so re-entering Edit without navigating shows the saved
// text, not the pre-save text.
async function saveDocEdit() {
  const path = _docEditState.path;
  const content = document.getElementById("docEditor").value;
  const saveBtn = document.getElementById("docEditSave");
  saveBtn.disabled = true;
  try {
    const data = await putJson("/api/file", { path, content });
    // The write already succeeded even if the user navigated away mid-save —
    // only the redundant re-render of a no-longer-shown doc is skipped.
    // Editing state for THIS path is still cleared either way, so a stale
    // textarea can't linger open over whatever the user navigated to.
    if (currentPath === path) {
      _docEditState.raw = content;
      const doc = document.getElementById("doc");
      doc.innerHTML = data.html;
      bindKnownObjectLinks(doc);
      bindWorkbenchFileLinks(doc);
      bindAnchorLinks(doc);
      renderDocToc(doc);
      renderMermaid(doc);
      renderPanelInventory(doc, path);
    }
    exitDocEdit({ discard: true });
  } catch (err) {
    alert(`Save failed: ${err}`);
  } finally {
    saveBtn.disabled = false;
  }
}

// Git history for the selected file, shown in the Trace tab.
async function loadFileHistory(path) {
  const section = document.getElementById("history-section");
  const list = document.getElementById("historyList");
  if (!section || !list) return;
  list.innerHTML = `<li class="history-loading">Loading history…</li>`;
  section.hidden = false;
  let data;
  try {
    data = await getJson(`/api/file/history?path=${encodeURIComponent(path)}`);
  } catch (err) {
    list.innerHTML = `<li class="history-empty">History unavailable: ${escapeHtml(String(err))}</li>`;
    return;
  }
  if (currentPath !== path) return; // navigated away mid-fetch
  const commits = (data && data.commits) || [];
  if (!commits.length) {
    section.hidden = true;
    return;
  }
  list.innerHTML = commits.map((c) => `
    <li class="history-row">
      <span class="history-meta">
        <code class="history-hash">${escapeHtml(c.hash || "")}</code>
        <span class="history-date">${escapeHtml(c.date || "")}</span>
        <span class="history-author">${escapeHtml(c.author || "")}</span>
      </span>
      <span class="history-subject">${escapeHtml(c.subject || "")}</span>
    </li>`).join("");
}

function bindWorkbenchFileLinks(root) {
  root.querySelectorAll("[data-workbench-file]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      loadFile(a.dataset.workbenchFile);
    });
  });
}

// markdownToHtml() (markdown.js) now renders [label](url) as a plain <a href="...">, with no
// idea what file it was rendered from — that's a pure string-to-string renderer with no path
// context. A relative link like "rules/allocation-cap.md" only means something resolved against
// the CURRENT document's own directory (specs/requirements/ for a file at
// specs/requirements/diagrams.md), so that resolution has to happen here, client-side, once the
// current file's path is known. Skips anything already handled by another binder
// (data-workbench-file/data-object-id), in-page "#anchor" links (bindAnchorLinks' job), and
// absolute/external URLs (mailto:, http(s)://, a leading "/") — only a genuine relative path
// gets rewritten into an in-app file navigation.
function bindMarkdownRelativeLinks(root, currentPath) {
  root.querySelectorAll("a[href]").forEach((a) => {
    if (a.dataset.workbenchFile || a.dataset.objectId) return;
    const href = a.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(href)) return;
    const baseDir = currentPath.includes("/") ? currentPath.slice(0, currentPath.lastIndexOf("/")) : "";
    const resolved = normalizeNavPath(baseDir ? `${baseDir}/${href}` : href);
    a.dataset.workbenchFile = resolved;
    a.addEventListener("click", (e) => { e.preventDefault(); loadFile(resolved); });
  });
}

// In-page anchor links (TOC → section, "↑ Contents" → top) in rendered markdown.
// The doc is injected into a scrollable container, so native #hash navigation does
// not scroll it — intercept the click and scrollIntoView the target within the doc.
// Same GitHub-style slug rule bindAnchorLinks already uses to resolve
// existing "#foo" links against heading text — reused here so TOC-generated
// links land on the exact same target bindAnchorLinks would find for a
// hand-written anchor link.
function _headingSlug(text) {
  return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const DOC_TOC_MIN_HEADINGS = 3;

// Dynamic, optional table of contents: generated client-side from whatever
// H1-H3 headings the current file's rendered HTML actually has — no backend
// involvement, so it works for any markdown file without per-file setup.
// Hidden entirely below DOC_TOC_MIN_HEADINGS headings (not worth a TOC for
// a short page), and closed by default even when shown — "optional," not
// forced on every file view.
function renderDocToc(doc) {
  const toggle = document.getElementById("docTocToggle");
  const panel = document.getElementById("docToc");
  const list = document.getElementById("docTocList");
  if (!toggle || !panel || !list) return;

  // h1-h4: entity/use-case/page artifact documents (see markdown.js's entityArtifactMarkdown
  // etc.) render as an H2 title + H4 sections (no H3 at all — markdownToHtml maps "#" -> h2,
  // "###" -> h4, one level higher than the raw markdown's own hash count), so an h1-h3-only
  // selector caught just the single H2 title and never showed a TOC for any entity/use-case
  // page (always under DOC_TOC_MIN_HEADINGS). h4 is included for that reason, not h5+ — deeper
  // nesting isn't something any current document structure produces.
  const headings = [...doc.querySelectorAll("h1, h2, h3, h4")].filter((h) => h.textContent.trim());
  if (headings.length < DOC_TOC_MIN_HEADINGS) {
    toggle.hidden = true;
    panel.hidden = true;
    list.innerHTML = "";
    return;
  }

  const usedIds = new Set();
  const LEVEL_BY_TAG = { H1: 1, H2: 2, H3: 3, H4: 4 };
  list.innerHTML = headings.map((h) => {
    const text = h.textContent.trim();
    let id = h.id || _headingSlug(text) || "section";
    let unique = id;
    let n = 2;
    while (usedIds.has(unique)) { unique = `${id}-${n}`; n += 1; }
    usedIds.add(unique);
    if (!h.id) h.id = unique;
    const level = LEVEL_BY_TAG[h.tagName] || 3;
    return `<li class="doc-toc-item doc-toc-level-${level}"><a href="#${escapeHtml(unique)}" data-doc-toc-target="${escapeHtml(unique)}">${escapeHtml(text)}</a></li>`;
  }).join("");

  toggle.hidden = false;
  panel.hidden = true; // closed by default on every fresh file load

  list.querySelectorAll("[data-doc-toc-target]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const target = document.getElementById(a.dataset.docTocTarget);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function bindAnchorLinks(root) {
  root.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      if (!id) return;
      // match an explicit id, or a heading whose GitHub-style slug matches.
      let target = root.querySelector(`#${CSS.escape(id)}, [id="${id}"], [name="${id}"]`);
      if (!target) {
        target = [...root.querySelectorAll("h1,h2,h3,h4")].find(
          (h) => h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === id
        );
      }
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

// ----- Product Dashboard (5 core memory categories) ----------------------
// Renders the five business memory buckets — Capabilities / Entities /
// Business Rules / Use Cases / Workflows — each as a condensed table
// with status icons:
//   ✓ Built     — has src and/or tests and/or db (real implementation)
//   ◐ Specified — only memory and/or docs reference it (design cascade,
//                  no executable artifacts yet)
//   — Orphan    — nothing references it
// Click a row to render the full breakdown in the right panel.

const _PROD_BUCKETS = [
  { label: "Capabilities",   prefix: "specs/requirements/capabilities/" },
  { label: "Entities",       prefix: "specs/requirements/entities/" },
  { label: "Business Rules", prefix: "specs/requirements/rules/" },
  { label: "Use Cases",      prefix: "specs/requirements/usecases/" },
  { label: "Workflows",      prefix: "specs/requirements/workflows/" },
];

function _hasImpl(m, kinds) {
  const impl = m.implemented_by || {};
  return kinds.some((k) => (impl[k] || []).length > 0);
}

function _prodStatus(m) {
  if (_hasImpl(m, ["src", "tests", "db"])) return { mark: "✓", cls: "built", label: "Built" };
  if (_hasImpl(m, ["specs", "docs"])) return { mark: "◐", cls: "spec", label: "Specified" };
  return { mark: "—", cls: "orphan", label: "Orphan" };
}

function _mergeImpl(target, source) {
  for (const [kind, values] of Object.entries(source || {})) {
    if (!Array.isArray(values)) continue;
    const existing = new Set(target[kind] || []);
    for (const value of values) existing.add(value);
    target[kind] = [...existing];
  }
}

function _aggregateCapabilityItems(all) {
  const prefix = "specs/requirements/capabilities/";
  const bySlug = new Map();
  for (const item of all) {
    const spec = item.spec || "";
    if (!spec.startsWith(prefix)) continue;
    const tail = spec.slice(prefix.length);
    const slug = tail.split("/")[0] || "";
    if (!slug || slug.toLowerCase() === "readme.md") continue;
    let aggregate = bySlug.get(slug);
    if (!aggregate) {
      aggregate = {
        spec: `${prefix}${slug}/overview.md`,
        implemented_by: {},
        counts: { implementors: 0 },
      };
      bySlug.set(slug, aggregate);
    }
    _mergeImpl(aggregate.implemented_by, item.implemented_by);
  }
  for (const aggregate of bySlug.values()) {
    aggregate.counts.implementors = Object.values(aggregate.implemented_by || {})
      .reduce((sum, values) => sum + (Array.isArray(values) ? values.length : 0), 0);
  }
  return [...bySlug.values()].sort((a, b) => a.spec.localeCompare(b.spec));
}

function _basename(path) {
  const parts = (path || "").split("/");
  const file = parts[parts.length - 1] || "";
  if (file.toLowerCase() === "overview.md" && parts.length > 1) return parts[parts.length - 2] || "overview";
  return file.replace(/\.md$/, "");
}

function renderProductDashboardHtml(bySpecs) {
  if (!bySpecs || bySpecs.missing) {
    return `<div class="prod-dashboard-empty">No manifest yet. Run any <code>mde go</code> to populate the product dashboard.</div>`;
  }
  const all = (bySpecs.specs_files || []).filter((m) => m.spec && !m.spec.endsWith("/"));
  const out = [`<div class="prod-dashboard">`];
  for (const { label, prefix } of _PROD_BUCKETS) {
    const items = prefix === "specs/requirements/capabilities/"
      ? _aggregateCapabilityItems(all)
      : all.filter((m) => m.spec.startsWith(prefix) && !_basename(m.spec).toLowerCase().startsWith("readme"))
        .sort((a, b) => a.spec.localeCompare(b.spec));
    const built = items.filter((m) => _hasImpl(m, ["src", "tests", "db"])).length;
    const spec  = items.filter((m) => !_hasImpl(m, ["src", "tests", "db"]) && _hasImpl(m, ["specs", "docs"])).length;
    const orph  = items.filter((m) => (m.counts?.implementors ?? 0) === 0).length;
    out.push(`<section class="prod-section">`);
    out.push(`<h3>${escapeHtml(label)} <span class="prod-count">[${items.length}]</span> <span class="prod-summary">${built} built · ${spec} specified · ${orph} orphan</span></h3>`);
    if (items.length === 0) {
      out.push(`<p class="prod-empty">No ${label.toLowerCase()} defined yet.</p>`);
    } else {
      out.push(`<table class="prod-table"><thead><tr><th></th><th>Name</th><th class="num">src</th><th class="num">tests</th><th class="num">db</th><th class="num">docs</th><th class="num">derived</th></tr></thead><tbody>`);
      for (const m of items) {
        const st = _prodStatus(m);
        const impl = m.implemented_by || {};
        const cell = (k) => {
          const n = (impl[k] || []).length;
          return n === 0 ? `<td class="num zero">—</td>` : `<td class="num">${n}</td>`;
        };
        out.push(`<tr class="prod-row" data-mem="${escapeHtml(m.spec)}" title="${escapeHtml(st.label)}"><td><span class="prod-status ${st.cls}">${st.mark}</span></td><td class="name">${escapeHtml(_basename(m.spec))}</td>${cell("src")}${cell("tests")}${cell("db")}${cell("docs")}${cell("specs")}</tr>`);
      }
      out.push(`</tbody></table>`);
    }
    out.push(`</section>`);
  }
  out.push(`</div>`);
  return out.join("");
}

function bindProductDashboard(root) {
  root.querySelectorAll(".prod-row").forEach((row) => {
    row.addEventListener("click", () => {
      const memPath = row.dataset.mem;
      if (memPath) renderProductDetailInPanel(memPath);
    });
    row.addEventListener("dblclick", () => {
      const memPath = row.dataset.mem;
      if (memPath) loadFile(memPath);
    });
  });
}

// Used only by the Product Dashboard below (a separate, still manifest-based
// feature from the file-refs-based Trace tab above) — kept isolated here so
// a missing manifest/by-specs.json degrades to "no manifest entry" rather
// than throwing.
let _prodDashboardBySpecsCache = null;
async function _ensureBySpecsCache() {
  if (_prodDashboardBySpecsCache === null) {
    try { _prodDashboardBySpecsCache = await getJson("/api/by-specs"); }
    catch { _prodDashboardBySpecsCache = { missing: true, specs_files: [] }; }
  }
  return _prodDashboardBySpecsCache;
}

async function renderProductDetailInPanel(memPath) {
  const bm = await _ensureBySpecsCache();
  const m = (bm.specs_files || []).find((x) => x.spec === memPath);
  const sel = document.getElementById("selected");
  if (!sel) return;
  if (!m) {
    sel.innerHTML = `<p class="empty-state">${escapeHtml(memPath)}<br><span class="muted">No manifest entry.</span></p>`;
    return;
  }
  const st = _prodStatus(m);
  const impl = m.implemented_by || {};
  const out = [];
  out.push(`<div class="prod-detail">`);
  out.push(`<div class="prod-detail-head"><span class="prod-status ${st.cls}">${st.mark}</span><strong>${escapeHtml(_basename(m.spec))}</strong></div>`);
  out.push(`<div class="prod-detail-path"><a class="prod-detail-open" href="#" data-mem-open="${escapeHtml(m.spec)}">${escapeHtml(m.spec)}</a></div>`);
  out.push(`<div class="prod-detail-status"><span class="prod-status-pill ${st.cls}">${st.label}</span> · ${m.counts?.implementors ?? 0} implementor(s)</div>`);

  // Implementation (src/tests/db/docs) — what's actually built
  const implKinds = ["src", "tests", "db", "docs"];
  const hasAnyImpl = implKinds.some((k) => (impl[k] || []).length > 0);
  out.push(`<h4>Implementation</h4>`);
  if (!hasAnyImpl) {
    out.push(`<p class="prod-detail-empty muted">Nothing built yet.</p>`);
  } else {
    for (const kind of implKinds) {
      const items = impl[kind] || [];
      if (!items.length) continue;
      out.push(`<div class="prod-group"><div class="prod-group-title">${escapeHtml(kind)} (${items.length})</div><ul class="prod-impl-list">`);
      for (const it of items) {
        const cBy = it.created_by ?? it.implementor ?? "";
        const lBy = it.last_by ?? it.implementor ?? "";
        const plans = cBy === lBy ? `<span class="trace-tag">${escapeHtml(cBy)}</span>` : `<span class="trace-tag">${escapeHtml(cBy)}</span><span class="trace-arrow">→</span><span class="trace-tag">${escapeHtml(lBy)}</span>`;
        out.push(`<li><a class="prod-impl-link" href="#" data-impl-open="${escapeHtml(it.artifact ?? "")}">${escapeHtml(it.artifact ?? "")}</a>${plans}</li>`);
      }
      out.push(`</ul></div>`);
    }
  }

  // Derived memory — design cascade, not implementation
  const derived = impl["specs"] || [];
  out.push(`<h4>Derived memory <span class="muted">(specs that cite this)</span></h4>`);
  if (!derived.length) {
    out.push(`<p class="prod-detail-empty muted">No derived memory.</p>`);
  } else {
    out.push(`<ul class="prod-impl-list">`);
    for (const it of derived) {
      out.push(`<li><a class="prod-impl-link" href="#" data-impl-open="${escapeHtml(it.artifact ?? "")}">${escapeHtml(it.artifact ?? "")}</a></li>`);
    }
    out.push(`</ul>`);
  }

  // Created by + History
  if (m.created_by) {
    const c = m.created_by;
    const ip = c.implementor || {};
    out.push(`<h4>Created by</h4>`);
    out.push(`<p class="prod-created">${escapeHtml(ip.planId ?? "?")}${ip.intent_ref ? ` · ${escapeHtml(ip.intent_ref)}` : ""} · history ${c.history ?? "?"}</p>`);
  }

  out.push(`</div>`);
  sel.innerHTML = out.join("");
  // Wire link clicks: clicking a path opens the file in the center.
  sel.querySelectorAll("[data-mem-open]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); loadFile(a.dataset.memOpen); }));
  sel.querySelectorAll("[data-impl-open]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); loadFile(a.dataset.implOpen); }));
}

// ----- Home view --------------------------------------------------------

// Startup landing: the landing file can be missing or unreadable (a new app, a typo in
// app.json, a path the server refuses). Show that in the document area instead of failing init.
async function loadLandingPage() {
  try {
    await loadHome({ historyMode: "replace" });
  } catch (err) {
    console.warn("[workbench] init: landing page failed", err);
    const doc = document.getElementById("doc");
    if (doc) doc.innerHTML = `<p class="empty-state">Could not open the landing page: ${escapeHtml(String(err))}. Pick a file from the tree.</p>`;
  }
}

async function loadHome(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();  // leaving the App view → hide (not destroy) the live-app iframe
  // Landing view: the project-configured default file (settings.ui.defaultFile),
  // falling back to the first file in the tree.
  const target = (activeMenu === "knowledge" && currentDefaultFile) || firstFilePathFromTree(currentTree);
  if (target) {
    await loadFile(target, { historyMode });
    return;
  }
  currentPath = null;
  persistCurrentView("");
  syncBrowserHistory("", historyMode);
  document.getElementById("docTitle").textContent = activeMenu === "mde-docs" ? "Docs" : "Walkthrough";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  _docTabState.path = null;
  _docTabState.isSpec = false;
  document.getElementById("doc").innerHTML = `<p class="empty-state">No pages are available in this menu.</p>`;
  applyNavSelection();
}

// ---- Live app view (SPIKE) -----------------------------------------------
// Embeds the running project app in an iframe and bridges its annotations into
// the Workbench store via postMessage. The app side runs mde-annotate-bridge.js.

let appBridgeReady = false;
// The detected app origin (e.g. "http://localhost:5173"), captured on loadApp so
// focus-navigation builds absolute iframe URLs without re-detecting or guessing.
let appBaseUrl = null;
// The app's current in-iframe route (e.g. "/demo-2/employees" through the
// proxy). Drives which notes/markers show while the live app view is open.
let appCurrentRoute = null;
// The exact src the iframe was loaded with (proxy path "/demo-2/" or direct
// "http://localhost:5173"). Refresh reloads THIS — robust for both cases and
// avoids mis-resolving an absolute route against a folder base.
let appFrameSrc = null;
// True when the iframe is loaded via the same-origin workbench proxy (/<id>/),
// so the app's reported routes are already prefixed and need no rebasing.
let appViaProxy = false;

// The live-app iframe is parked in the persistent #appHost so it survives view
// switches. Show it (App view) / hide it (any other view) instead of destroying
// it, so returning to the app is instant and its in-app state is kept.
function showAppHost() {
  const host = document.getElementById("appHost");
  if (host) host.hidden = false;
}
function hideAppHost() {
  const host = document.getElementById("appHost");
  if (host) host.hidden = true;
  // Every non-loadFile view (Types, Tags, Graph, Current, Annotations,
  // Releases, Timeline, ...) calls this as its first navigation step, same as
  // loadFile does directly — so this is the one shared choke point where an
  // open markdown edit can be discarded no matter which view is being left,
  // without every future load*View function needing to remember to call
  // exitDocEdit itself.
  exitDocEdit({ discard: true });
}

// Update the app-view status pill (loading / loaded / failed) without clobbering
// the URL it shows. A frame that stays on "loading" is the visible signal that
// the iframe never rendered (e.g. blocked by X-Frame-Options or a 404 base path).
// ALL #appStatus writers must go through this — assigning textContent on the
// container destroys the pill's child spans and every later update silently
// no-ops. `message` renders beside the dot/label/url (textContent: XSS-safe).
function setAppStatus(state, message) {
  const el = document.getElementById("appStatus");
  if (!el) return;
  if (state) {
    el.classList.remove("app-status-loading", "app-status-loaded", "app-status-failed");
    el.classList.add(`app-status-${state}`);
    const label = el.querySelector(".app-status-label");
    if (label) label.textContent = state === "loaded" ? "loaded" : state === "failed" ? "failed" : "loading";
  }
  const msg = el.querySelector(".app-status-msg");
  if (msg) msg.textContent = message || "";
}

function appIframePagePath(fallback = "/") {
  const frame = document.getElementById("appFrame");
  let path = "";
  try {
    // Same-origin proxy iframes expose the real document URL; use that so app
    // annotations keep the app folder, e.g. /demo-2/employees.
    const href = frame?.contentWindow?.location?.href || frame?.contentDocument?.URL || "";
    if (href && href !== "about:blank") {
      const url = new URL(href, location.origin);
      path = `${url.pathname}${url.search}${url.hash}`;
    }
  } catch (_) {
    // Direct-port iframes may be cross-origin; fall back to the bridge payload.
  }
  path = path || fallback || "/";
  return path.charAt(0) === "/" ? path : `/${path}`;
}

// Types/Tags/Graph views — extracted to views/concepts-view.js. Dynamically imported and
// bound once in init() (see loadViewModules()).
let loadTypesView = async () => {};
let loadTagsView = async () => {};
let loadGraphView = async () => {};

// Entity data grid / use-case run form — extracted to views/entity-data-view.js and
// views/use-case-run-view.js respectively. Bound once in init() (see loadViewModules()); kept
// here even though nothing in THIS file currently calls them (router.js/the tree click handlers
// invoke each view's own exported entry point directly through a different path) — see each
// module's own header comment for its real call site.
let loadEntityDataView = async () => {};
let loadUseCaseRunView = async () => {};
// Roles/Notes views — extracted to views/roles-notes-view.js. Bound once in init().
let loadRolesView = async () => {};
let loadNotesView = async () => {};

// "Current" (Work tree): the project's uncommitted + not-yet-packaged
// changes, reusing GET /api/vcs/status as-is (routes/vcs.py's existing "Create
// Pull Request Package" status endpoint) — same file-status data already
// shown in the Trace tab's PR-package section, surfaced here as its own
// synthetic view so it's reachable from the Work tree without opening a file
// first.
async function loadCurrentChangesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  currentPath = "__current__";
  persistCurrentView(currentPath);
  syncBrowserHistory(currentPath, historyMode);
  document.getElementById("docTitle").textContent = "Current";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  _docTabState.path = null;
  _docTabState.isSpec = false;
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading current changes…</p>`;

  let data;
  try {
    data = await getJson(vcsApiUrl("/status"));
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load current changes: ${escapeHtml(String(err))}</p>`;
    return;
  }

  if (!data.available) {
    doc.innerHTML = `<div class="types-view"><header class="types-view-header"><h1>Current</h1>
      <p class="types-view-subtitle">${escapeHtml(data.error || "Not a git repository.")}</p></header></div>`;
    return;
  }

  const files = data.files || [];
  const since = data.lastPackage
    ? `since last package (${escapeHtml(data.lastPackage.commitHash)})`
    : "since repo start (no package yet)";

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Current</h1>
        <p class="types-view-subtitle">${files.length} changed file(s) ${since} on ${escapeHtml(data.branch || "current branch")}</p>
      </header>
      ${files.length ? `<ul class="current-changes-list">
        ${files.map((f) => `
          <li class="current-changes-item">
            <a href="#" class="trace-artifact-link" data-workbench-file="${escapeHtml(f.path)}">${escapeHtml(f.path)}</a>
            <span class="current-changes-label current-changes-${escapeHtml(f.status || "")}">${escapeHtml(f.label || f.status || "")}</span>
            ${f.alreadyCommitted ? `<span class="current-changes-committed">committed</span>` : ""}
          </li>`).join("")}
      </ul>` : `<p class="empty-state">No changes ${since}.</p>`}
    </div>`;
  bindWorkbenchFileLinks(doc);
}

// Header Annotation Bar's count badge -> full, project-wide annotations list in the main
// panel — moved to views/annotations.js (loadAnnotationsView), reassigned in loadViewModules().
let loadAnnotationsView = async () => {};

// "Releases" and "Git Issues" (Work tree) land in a follow-up pass; stubbed
// here so the nav buttons wired above don't error before those are built.
// "Releases" (Work tree): git-tagged commits, reusing the same tag-detection
// machinery the Timeline tab already has server-side (GET /api/releases
// filters routes/timeline.py's _commit_entries down to tagged commits).
// "Add Release" creates a new git tag via POST /api/releases -- a local,
// reversible action (no push), same trust level as the PR-package commit
// endpoint.
async function loadReleasesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  currentPath = "__releases__";
  persistCurrentView(currentPath);
  syncBrowserHistory(currentPath, historyMode);
  document.getElementById("docTitle").textContent = "Releases";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  _docTabState.path = null;
  applyNavSelection();
  await _renderReleasesList();
}

async function _renderReleasesList() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  doc.innerHTML = `<p class="empty-state">Loading releases…</p>`;
  let data;
  try {
    data = await getJson("/api/releases");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load releases: ${escapeHtml(String(err))}</p>`;
    return;
  }
  const releases = data.releases || [];

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Releases</h1>
        <p class="types-view-subtitle">Git tags on this project, newest first.</p>
      </header>
      <form id="addReleaseForm" class="add-release-form">
        <input id="addReleaseName" placeholder="Tag name, e.g. v1.2.0" required>
        <input id="addReleaseCommit" placeholder="Commit (default: HEAD)">
        <input id="addReleaseMessage" placeholder="Message (optional — creates an annotated tag)">
        <button type="submit">Add Release</button>
      </form>
      <p id="addReleaseError" class="add-release-error" hidden></p>
      ${releases.length ? `<ul class="release-list">
        ${releases.map((r) => {
          const d = r.detail || {};
          const tags = (d.tags || []).map((t) => `<span class="timeline-tag-chip">${escapeHtml(t)}</span>`).join("");
          return `<li class="release-item">
            <div class="release-item-header">${tags}<span class="release-item-hash">${escapeHtml(d.shortHash || "")}</span></div>
            <div class="release-item-title">${escapeHtml(r.title || "")}</div>
            <div class="release-item-meta">${escapeHtml(d.author || "")} · ${escapeHtml(_formatIsoDate(r.at))}</div>
          </li>`;
        }).join("")}
      </ul>` : `<p class="empty-state">No releases (git tags) yet.</p>`}
    </div>`;

  document.getElementById("addReleaseForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const errorEl = document.getElementById("addReleaseError");
    if (errorEl) errorEl.hidden = true;
    const name = document.getElementById("addReleaseName")?.value.trim();
    const commit = document.getElementById("addReleaseCommit")?.value.trim();
    const message = document.getElementById("addReleaseMessage")?.value.trim();
    if (!name) return;
    try {
      const res = await fetch(projectApiUrl("/api/releases"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, commit: commit || undefined, message: message || undefined }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (errorEl) { errorEl.textContent = body.error || "Failed to create release."; errorEl.hidden = false; }
        return;
      }
      await _renderReleasesList();
    } catch (err) {
      if (errorEl) { errorEl.textContent = String(err); errorEl.hidden = false; }
    }
  });
}
// Work-tree sidebar (Reviews/Releases/Git Issues) — moved to views/work-tree.js.
let initWorkTreeFolders = () => {};
let toggleWorkTreeFolder = async () => {};
let openWorkTreeItemDetail = async () => {};

const TIMELINE_KIND_META = {
  commit: { icon: "⎇", label: "Commit" },
  release: { icon: "🚀", label: "Release" },
  review: { icon: "☑", label: "Review" },
  work: { icon: "📝", label: "Work" },
};

function timelineEntryDetailHtml(entry) {
  if (entry.kind === "commit" || entry.kind === "release") {
    const d = entry.detail || {};
    const tags = (d.tags || []).map((t) => `<span class="timeline-tag-chip">${escapeHtml(t)}</span>`).join("");
    const statusChip = entry.kind === "commit" && d.releaseStatus
      ? `<span class="timeline-status-chip timeline-status-chip-${escapeHtml(d.releaseStatus)}">${escapeHtml(d.releaseStatus)}</span>`
      : "";
    // Only a commit that IS some branch's tip (or the synthetic
    // uncommitted-changes row) shows branch-name chip(s) — repeating them on
    // every commit in the lane would just be noise; the rail's color already
    // carries the lane identity down through the rest of that branch's
    // history. Several branches can share one tip commit (a branch just
    // created off another, no commits of its own yet) — show one chip per
    // branch rather than picking a single winner and hiding the rest.
    const branchChip = (d.branchTips || []).map((name) =>
      `<span class="timeline-branch-chip" style="border-color:${_timelineLaneColor(d.lane || 0)}">${escapeHtml(name)}${d.isUncommitted ? " (uncommitted)" : ""}</span>`
    ).join("");
    const hashLabel = d.isUncommitted ? "" : `${escapeHtml(d.shortHash || "")} · `;
    const authorLabel = d.isUncommitted ? "" : `${escapeHtml(d.author || "")}`;
    return `<span class="timeline-meta">${hashLabel}${authorLabel}</span>${branchChip}${statusChip}${tags}`;
  }
  if (entry.kind === "review") {
    const d = entry.detail || {};
    return `<span class="timeline-meta">Scope: ${escapeHtml((d.scope || []).join(", ") || "none")} · ${d.reviewedCount || 0} / ${d.pageCount || 0} assessed</span>`;
  }
  if (entry.kind === "work") {
    const d = entry.detail || {};
    return `<span class="timeline-meta">${escapeHtml(d.path || "")}</span>`;
  }
  return "";
}

const TIMELINE_LANE_COLORS = ["#6b8afd", "#f2994a", "#27ae60", "#bb6bd9", "#eb5757", "#2d9cdb", "#f2c94c"];

function _timelineLaneColor(lane) {
  return TIMELINE_LANE_COLORS[lane % TIMELINE_LANE_COLORS.length];
}

// One row's slice of the branch graph rail, pinned as the leftmost column of
// every row (commit, release, review, work, and day-divider rows alike) so
// the graph reads as one unbroken column down the whole panel instead of a
// per-entry decoration. Built from CSS-positioned segments (not fixed-size
// SVG) because rows have no fixed height here — a wrapped title or a day
// header is taller than a one-line commit row, and percentage/flex-based
// absolute positioning adapts to that automatically where a hardcoded SVG
// pixel height would misalign the moment a row wraps.
//
// Every lane that is "in flight" at this row (has a commit somewhere above
// AND somewhere below it in the flattened, newest-first list) gets a plain
// vertical pass-through line for its full height. On TOP of that, this
// entry's own lane (if it's commit-like) gets: a line segment only down to
// its dot (not the full height, so the dot reads as sitting ON the line,
// not floating below it), the dot itself, and — for a merge or a fork whose
// parent lives in a different lane — a colored connector continuing to that
// parent's lane for the bottom half of the row.
function _timelineGraphRailHtml(entry, flatEntries, railWidth) {
  const isCommitLike = entry.kind === "commit" || entry.kind === "release";
  const d = entry.detail || {};
  const idx = flatEntries.indexOf(entry);
  const segments = [];

  const commitLikeBefore = flatEntries.slice(0, idx).filter((e) => e.kind === "commit" || e.kind === "release");
  const commitLikeAfter = flatEntries.slice(idx + 1).filter((e) => e.kind === "commit" || e.kind === "release");
  const lanesBefore = new Set(commitLikeBefore.map((e) => e.detail?.lane || 0));
  const lanesAfter = new Set(commitLikeAfter.map((e) => e.detail?.lane || 0));

  const laneX = (lane) => 8 + lane * 14;

  // Full-height pass-through for every lane in flight, excluding this row's
  // own lane if it's commit-like (that one gets custom above/below segments
  // below so the dot sits correctly on top of it).
  const ownLane = isCommitLike ? (d.lane || 0) : null;
  const inFlightLanes = new Set([...lanesBefore].filter((l) => lanesAfter.has(l)));
  if (isCommitLike) inFlightLanes.delete(ownLane);
  // A lane also needs a pass-through line for JUST the top half or bottom
  // half when it starts or ends adjacent to this exact row (so a fork point
  // one row away still looks continuous rather than gapped).
  for (const lane of inFlightLanes) {
    const x = laneX(lane);
    const color = _timelineLaneColor(lane);
    segments.push(`<div class="timeline-rail-line" style="left:${x}px;top:0;bottom:0;background:${color};opacity:.3"></div>`);
  }

  if (isCommitLike) {
    const x = laneX(ownLane);
    const color = _timelineLaneColor(ownLane);

    // Upward half: only if the row directly above continues this same lane.
    const prev = idx > 0 ? flatEntries[idx - 1] : null;
    const prevIsCommitLike = prev && (prev.kind === "commit" || prev.kind === "release");
    if (prevIsCommitLike && (prev.detail?.lane || 0) === ownLane) {
      segments.push(`<div class="timeline-rail-line" style="left:${x}px;top:0;height:50%;background:${color}"></div>`);
    }

    // Downward half: one segment per parent — straight if the parent stays
    // in this lane, a diagonal (CSS gradient wedge, approximated as a
    // colored triangle-ish skew) to the parent's lane otherwise.
    for (const parentShort of d.parents || []) {
      const parentEntry = flatEntries.find((e) => e.detail?.shortHash === parentShort);
      const parentLane = parentEntry ? (parentEntry.detail?.lane || 0) : ownLane;
      if (parentLane === ownLane) {
        segments.push(`<div class="timeline-rail-line" style="left:${x}px;top:50%;height:50%;background:${color}"></div>`);
      } else {
        const parentX = laneX(parentLane);
        const parentColor = _timelineLaneColor(parentLane);
        const left = Math.min(x, parentX);
        const width = Math.abs(parentX - x);
        const flip = parentX < x ? "1" : "0";
        segments.push(`<svg class="timeline-rail-fork" style="left:${left}px;width:${width}px;top:50%;height:50%;" viewBox="0 0 ${width} 20" preserveAspectRatio="none">
          <path d="M ${flip === "1" ? width : 0} 0 C ${flip === "1" ? width : 0} 12, ${flip === "1" ? 0 : width} 12, ${flip === "1" ? 0 : width} 20" stroke="${parentColor}" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>
        </svg>`);
      }
    }

    const dotFill = d.isUncommitted ? "none" : color;
    const dotStroke = d.isUncommitted ? color : "none";
    const dotDash = d.isUncommitted ? "dashed" : "solid";
    segments.push(`<div class="timeline-rail-dot${d.isUncommitted ? " timeline-rail-dot-hollow" : ""}" style="left:${x}px;${d.isUncommitted ? `border-color:${dotStroke};border-style:${dotDash}` : `background:${dotFill}`}"></div>`);
  }

  return `<div class="timeline-graph-rail" style="width:${railWidth}px">${segments.join("")}</div>`;
}

// A day-divider row sits BETWEEN two real entries (or at the very top/bottom
// of the list) and carries no commit of its own, but every lane still "in
// flight" across it — active both before and after — needs a full-height
// pass-through line so the graph doesn't visibly reset at each date change.
// flatIndex is the position the divider would occupy if it were spliced into
// flatEntries (i.e. the index of the first real entry that follows it).
function _timelineDividerRailHtml(flatEntries, flatIndex, railWidth) {
  const commitLikeBefore = flatEntries.slice(0, flatIndex).filter((e) => e.kind === "commit" || e.kind === "release");
  const commitLikeAfter = flatEntries.slice(flatIndex).filter((e) => e.kind === "commit" || e.kind === "release");
  const lanesBefore = new Set(commitLikeBefore.map((e) => e.detail?.lane || 0));
  const lanesAfter = new Set(commitLikeAfter.map((e) => e.detail?.lane || 0));
  const inFlightLanes = [...lanesBefore].filter((l) => lanesAfter.has(l));
  const segments = inFlightLanes.map((lane) => {
    const x = 8 + lane * 14;
    const color = _timelineLaneColor(lane);
    return `<div class="timeline-rail-line" style="left:${x}px;top:0;bottom:0;background:${color};opacity:.3"></div>`;
  });
  return `<div class="timeline-graph-rail" style="width:${railWidth}px">${segments.join("")}</div>`;
}

function _dayKeyFor(atIso) {
  const parsed = new Date(atIso);
  return Number.isNaN(parsed.getTime())
    ? (atIso || "").slice(0, 10)
    : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function timelineDayLabel(dayKey) {
  // dayKey is a bare "YYYY-MM-DD" local-calendar-day key (see loadTimelineView) —
  // parse its parts directly rather than via `new Date(dayKey)`, which treats a
  // bare date string as UTC midnight and would shift the label a day off in
  // negative-UTC-offset timezones.
  const [y, m, d] = dayKey.split("-").map(Number);
  if (!y || !m || !d) return dayKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

// Timeline: a vertical, chronologically-merged feed of the three things that
// mark project progress — commits, review sessions, and dated work/ record
// files — grouped by day, newest first. Lives in the right panel (a Trace-
// tab sibling) rather than the main doc pane, so it stays visible alongside
// whatever file is currently open instead of replacing it.
async function loadTimelineView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  currentPath = "__timeline__";
  persistCurrentView(currentPath);
  syncBrowserHistory(currentPath, historyMode);
  document.getElementById("docTitle").textContent = "Timeline";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  _docTabState.path = null;
  _docTabState.isSpec = false;
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<div id="timelinePanel" class="right-timeline-panel"></div><div id="timelineSelectionBarHost"></div>`;
  await loadTimelinePanel();
}

async function loadTimelinePanel() {
  const panel = document.getElementById("timelinePanel");
  if (!panel) return;
  panel.innerHTML = `<p class="empty-state">Loading timeline…</p>`;

  let data;
  try {
    data = await getJson("/api/timeline");
  } catch (err) {
    panel.innerHTML = `<p class="empty-state">Failed to load timeline: ${escapeHtml(String(err))}</p>`;
    return;
  }

  const entries = data.entries || [];
  if (!entries.length) {
    panel.innerHTML = `<p class="empty-state">No commits, reviews, or work files found yet.</p>`;
    return;
  }

  // Group by LOCAL calendar day, not a substring of the raw timestamp — git
  // commit timestamps carry a real UTC offset (e.g. -04:00) while work-file
  // entries are bare local dates, so slicing the ISO string's first 10
  // characters would split same-evening events across two day headers
  // whenever an offset crosses midnight in either direction.
  const days = new Map();
  for (const entry of entries) {
    const parsed = new Date(entry.at);
    const day = Number.isNaN(parsed.getTime())
      ? (entry.at || "").slice(0, 10)
      : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }

  // The branch graph rail: entries arrive newest-first, each commit-like
  // entry already carries its lane index from the backend (a minimal
  // git-graph-style layout — see _assign_lanes in timeline.py) except the
  // synthetic "uncommitted changes" entry, which has no lane of its own and
  // inherits whichever lane its branch's tip commit occupies.
  const flatEntries = [...days.values()].flat();
  const laneByBranchTip = new Map();
  for (const entry of flatEntries) {
    const d = entry.detail || {};
    if (d.lane != null) for (const name of d.branchTips || []) laneByBranchTip.set(name, d.lane);
  }
  for (const entry of flatEntries) {
    const d = entry.detail || {};
    if (d.lane == null) {
      const matchedName = (d.branchTips || []).find((name) => laneByBranchTip.has(name));
      if (matchedName) d.lane = laneByBranchTip.get(matchedName);
    }
  }
  const maxLane = Math.max(0, ...flatEntries.map((e) => (e.detail && e.detail.lane) || 0));
  const railWidth = 16 + maxLane * 14;

  // A commit is where a branch STARTS (in this graph's view of history) when
  // its own lane differs from every one of its parents' lanes — i.e. the
  // fork point. Label it with the branch name so lane color alone isn't the
  // only way to tell "a new branch began here" and which one it is.
  for (const entry of flatEntries) {
    const d = entry.detail || {};
    if (entry.kind !== "commit" && entry.kind !== "release") continue;
    if (!d.parents || !d.parents.length) continue;
    const ownLane = d.lane || 0;
    const parentLanes = d.parents.map((p) => {
      const parentEntry = flatEntries.find((e) => e.detail?.shortHash === p);
      return parentEntry ? (parentEntry.detail?.lane || 0) : ownLane;
    });
    if (parentLanes.every((l) => l !== ownLane)) {
      d.isBranchOrigin = true;
      d.originBranchName = (d.branches || [])[0] || (d.branchTips || [])[0] || "";
    }
  }

  // One flat, continuous list — day headers are ROWS in the same <ol> as the
  // entries, not separate sections each starting their own list. Splitting
  // into per-day <ol>s broke the graph rail visually at every day boundary
  // (each list restarted its own connector) and left the rail floating next
  // to each entry rather than forming one unbroken column down the panel.
  const rows = [];
  for (const [day, dayEntries] of days.entries()) {
    rows.push({ isDayDivider: true, day });
    for (const entry of dayEntries) rows.push({ entry });
  }
  // Precompute each row's position in flatEntries (day-divider rows aren't
  // themselves in flatEntries, but need to know "the next real entry's
  // index" to ask the rail helper which lanes are in flight across them).
  let _flatCursor = 0;
  for (const row of rows) {
    if (row.isDayDivider) {
      row.flatIndex = _flatCursor;
    } else {
      _flatCursor += 1;
    }
  }

  panel.innerHTML = `
    <div class="timeline-view">
      <p class="types-view-subtitle">Last ${entries.length} events.</p>
      <div class="timeline-track">
        <ol class="timeline-entries">
          ${rows.map((row) => {
            if (row.isDayDivider) {
              const dividerRail = _timelineDividerRailHtml(flatEntries, row.flatIndex, railWidth);
              return `<li class="timeline-day-divider">
                ${dividerRail}
                <h2 class="timeline-day-label">${escapeHtml(timelineDayLabel(row.day))}</h2>
              </li>`;
            }
            const entry = row.entry;
            const meta = TIMELINE_KIND_META[entry.kind] || { icon: "•", label: entry.kind };
            const clickable = entry.kind === "review" || entry.kind === "work";
            // Only plain commits get a release-status color (released /
            // reviewed / pending, relative to the nearest release tag) —
            // a "release" entry IS the release point, and review/work
            // entries have their own fixed kind color.
            const releaseStatus = entry.kind === "commit" ? entry.detail?.releaseStatus : null;
            const statusClass = releaseStatus ? ` timeline-status-${releaseStatus}` : "";
            // Both "commit" and "release" entries are real git commits —
            // either can anchor a Review's baseline/target.
            const isCommitLike = entry.kind === "commit" || entry.kind === "release";
            const commitHash = isCommitLike ? entry.detail?.hash : null;
            const packageLink = releaseStatus === "pending" && !entry.detail?.isUncommitted
              ? `<button type="button" class="timeline-package-link" data-timeline-package="1" title="Create a Pull Request Package (packages everything since the last package)">Package</button>`
              : "";
            const rail = _timelineGraphRailHtml(entry, flatEntries, railWidth);
            const branchOriginBanner = entry.detail?.isBranchOrigin
              ? `<div class="timeline-branch-origin" style="color:${_timelineLaneColor(entry.detail.lane || 0)}">
                   New branch <strong>${escapeHtml(entry.detail.originBranchName || "")}</strong> · ${escapeHtml(timelineDayLabel(_dayKeyFor(entry.at)))}
                 </div>`
              : "";
            return `
            <li class="timeline-entry timeline-entry-${entry.kind}${statusClass}">
              ${rail}
              ${isCommitLike && !entry.detail?.isUncommitted ? `
              <label class="timeline-select" title="Select for Review">
                <input type="checkbox" class="timeline-select-checkbox" data-timeline-commit="${escapeHtml(commitHash || "")}" data-timeline-commit-title="${escapeHtml(entry.title)}">
              </label>` : `<span class="timeline-select-spacer"></span>`}
              <div class="timeline-entry-clickzone${clickable ? " timeline-entry-clickable" : ""}"
                   ${entry.kind === "review" ? `data-timeline-review="${escapeHtml(entry.id)}"` : ""}
                   ${entry.kind === "work" ? `data-workbench-file="${escapeHtml(entry.detail?.path || "")}"` : ""}>
                <span class="timeline-entry-icon" title="${escapeHtml(releaseStatus ? `${meta.label} · ${releaseStatus}` : meta.label)}">${meta.icon}</span>
                <div class="timeline-entry-body">
                  ${branchOriginBanner}
                  <div class="timeline-entry-title">${escapeHtml(entry.title)}${packageLink}</div>
                  ${timelineEntryDetailHtml(entry)}
                </div>
              </div>
            </li>`;
          }).join("")}
        </ol>
      </div>
    </div>`;

  bindWorkbenchFileLinks(panel);
  panel.querySelectorAll("[data-timeline-review]").forEach((el) => {
    el.addEventListener("click", async () => {
      await openReview(el.dataset.timelineReview);
      await setRightTab("details");
    });
  });

  panel.querySelectorAll("[data-timeline-package]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await showPrPackageDialog();
    });
  });

  panel.querySelectorAll(".timeline-select-checkbox").forEach((cb) => {
    cb.addEventListener("change", () => updateTimelineSelectionBar(panel));
  });
  updateTimelineSelectionBar(panel);
}

// Exactly two selected commits (in either order) enables a floating bar
// offering to create a Review spanning them — baseline is whichever is
// chronologically earlier in the feed (the timeline renders newest-first,
// so the LATER-appearing checked entry is the earlier commit).
function updateTimelineSelectionBar(panel) {
  let bar = document.getElementById("timelineSelectionBar");
  const checked = [...panel.querySelectorAll(".timeline-select-checkbox:checked")];

  if (checked.length !== 2) {
    if (bar) bar.remove();
    return;
  }

  // DOM order within the panel is newest-first; the one appearing LATER in
  // that order is chronologically earlier (baseline), the one appearing
  // FIRST is later (target).
  const allCheckboxes = [...panel.querySelectorAll(".timeline-select-checkbox")];
  const [targetEl, baselineEl] = checked.sort(
    (a, b) => allCheckboxes.indexOf(a) - allCheckboxes.indexOf(b)
  );
  const baselineHash = baselineEl.dataset.timelineCommit;
  const targetHash = targetEl.dataset.timelineCommit;
  const baselineTitle = baselineEl.dataset.timelineCommitTitle;
  const targetTitle = targetEl.dataset.timelineCommitTitle;

  if (!bar) {
    bar = el("div", { id: "timelineSelectionBar", class: "timeline-selection-bar" });
    const host = document.getElementById("timelineSelectionBarHost") || panel;
    host.appendChild(bar);
  }
  bar.innerHTML = `
    <div class="timeline-selection-summary">
      <span class="timeline-selection-label">Baseline</span>
      <span class="timeline-selection-title">${escapeHtml(baselineTitle || "")}</span>
      <span class="timeline-selection-arrow">→</span>
      <span class="timeline-selection-label">Target</span>
      <span class="timeline-selection-title">${escapeHtml(targetTitle || "")}</span>
    </div>
    <button type="button" id="timelineCreateReview" class="timeline-selection-create">Create Review</button>`;

  document.getElementById("timelineCreateReview")?.addEventListener("click", async () => {
    await showReviewCreateForm({
      title: `Review: ${targetTitle}`,
      scope: ["app"],
      baselineCommit: baselineHash,
      targetCommit: targetHash,
    });
    panel.querySelectorAll(".timeline-select-checkbox:checked").forEach((cb) => { cb.checked = false; });
    updateTimelineSelectionBar(panel);
  });
}

async function loadApp(options = {}) {
  const historyMode = options.historyMode || "push";
  exitDocEdit({ discard: true });
  currentPath = "app";
  persistCurrentView();
  syncBrowserHistory(currentPath, historyMode);
  document.getElementById("docTitle").textContent = "Live App";
  renderBreadcrumb("app/");
  clearTracePanel();
  loadFileDetails("", { force: true });

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading app info…</p>`;

  // Use the light /api/app/view (filesystem-only) — NOT /api/dashboard, which
  // blocks on the full text index (_ready) and made opening the App view wait
  // for the whole project to finish indexing. "Open in tab" was instant because
  // it uses app.url directly; now the iframe path is too.
  let app;
  try {
    app = await getJson("/api/app/view");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load app info: ${escapeHtml(String(err))}</p>`;
    return;
  }
  if (!app || !app.available || !app.url) {
    hideAppHost();
    doc.innerHTML = `<p class="empty-state">No runnable app detected for this project.</p>`;
    return;
  }
  // Load the app through the workbench's same-origin proxy (/<project-id>/) when
  // available: same-origin makes the annotation bridge reliable and hides the
  // app's internal port. Fall back to the direct port URL if no proxy path.
  // "Open in tab" always uses the direct URL (a new tab is its own origin).
  const frameSrc = app.proxyUrl || app.url;
  appViaProxy = Boolean(app.proxyUrl);
  appFrameSrc = frameSrc;
  // appBaseUrl drives focus-navigation. Proxy case: our origin + the folder,
  // keeping the trailing slash so a relative route resolves UNDER /<id>/ (an
  // absolute "/route" against ".../demo-2" would drop the folder and load the
  // workbench root). Direct case: the app's own origin.
  try {
    appBaseUrl = app.proxyUrl
      ? new URL(app.proxyUrl, location.origin).href   // e.g. http://host:8081/demo-2/
      : new URL(app.url).origin;
  } catch (_) { appBaseUrl = app.url; }

  // Toolbar lives in #doc (cheap to rebuild). The iframe lives in the PERSISTENT
  // #appHost so it survives view switches — returning to the App view re-shows
  // the already-loaded app instantly (in-app route preserved) instead of a cold
  // reload. The iframe is only (re)created when the project/src changes.
  doc.innerHTML = `
    <div class="app-view">
      <div class="app-view-toolbar" data-annotations-ui>
        <button id="appStart" class="command-run-btn">Start</button>
        <button id="appRefresh" class="command-run-btn" title="Reload the app in the iframe">Refresh</button>
        <a href="${escapeHtml(app.url)}" target="_blank" rel="noreferrer" class="view-open-link">Open in tab ↗</a>
        <span id="appStatus" class="app-status app-status-loading"
              title="iframe requests ${escapeHtml(new URL(frameSrc, location.origin).href)}${appViaProxy ? ` — proxied to ${escapeHtml(app.url)}` : ""}">
          <span class="app-status-dot"></span>
          <span class="app-status-label">loading</span>
          <code class="app-status-url">${escapeHtml(app.url)}${appViaProxy ? ` <span class="app-status-via">via ${escapeHtml(frameSrc)}</span>` : ""}</code>
          <span class="app-status-msg"></span>
        </span>
      </div>
    </div>`;

  const appHost = document.getElementById("appHost");
  let frame = document.getElementById("appFrame");
  const sameApp = frame && frame.dataset.src === frameSrc;
  if (!sameApp) {
    // New/changed app → (re)build the iframe once into the persistent host.
    appHost.innerHTML = `
      <iframe id="appFrame" class="app-view-frame" data-src="${escapeHtml(frameSrc)}"
              src="${escapeHtml(frameSrc)}"
              style="width:100%;height:70vh;border:1px solid var(--border,#ccc);"></iframe>`;
    frame = document.getElementById("appFrame");
    appBridgeReady = false;
    // Announce our origin to the app once it loads (handshake → no WB port literal).
    // Repeat a few times to beat any bridge/listener registration race.
    frame.addEventListener("load", () => {
      setAppStatus("loaded");
      let tries = 0;
      const sayHello = () => {
        try {
          frame.contentWindow.postMessage({ type: "mde-wb-hello", origin: location.origin }, "*");
        } catch (_) { /* cross-origin: app receives via its own message listener */ }
        if (++tries < 5 && !appBridgeReady) setTimeout(sayHello, 200);
      };
      sayHello();
    });
  }
  // Show the persistent app host (it may have been hidden by another view).
  showAppHost();

  document.getElementById("appRefresh")?.addEventListener("click", () => {
    reloadAppFrame();
    setAppStatus("loading");
  });


  document.getElementById("appStart")?.addEventListener("click", async () => {
    const status = document.getElementById("appStatus");
    setAppStatus("loading", "Starting...");
    try {
      let res = await fetch(projectApiUrl("/api/app/start"), { method: "POST" });
      let data = await res.json();
      if (!data.ok && res.status === 409 && Array.isArray(data.listeners) && data.listeners.length) {
        const summary = formatAppListeners(data.listeners);
        const kill = window.confirm(`App ports are already in use:\n\n${summary}\n\nStop these listeners and try Start again?`);
        if (!kill) {
          setAppStatus("failed", `Start failed: ${data.output || ""}`);
          return;
        }
        setAppStatus("loading", "Stopping existing app listeners...");
        const stopRes = await fetch(projectApiUrl("/api/app/stop-listeners"), { method: "POST" });
        const stopData = await stopRes.json();
        if (!stopData.ok) {
          setAppStatus("failed", `Stop failed: ${stopData.output || ""}`);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 800));
        setAppStatus("loading", "Starting...");
        res = await fetch(projectApiUrl("/api/app/start"), { method: "POST" });
        data = await res.json();
      }
      if (!data.ok) {
        setAppStatus("failed", `Start failed: ${data.output || ""}`);
        return;
      }
      // Poll until the app port is listening again, then auto-refresh the iframe.
      const logNote = data.logPath ? ` Log: ${data.logPath}` : "";
      setAppStatus("loading", `Started - waiting for the app to come back...${logNote}`);
      await waitForAppThenReload(status, { logPath: data.logPath || "" });
    } catch (err) {
      setAppStatus("failed", `Start error: ${String(err)}`);
    }
  });

  applyNavSelection();
}

function formatAppListeners(listeners) {
  return listeners.map((item) => {
    const pids = Array.isArray(item.pids) ? item.pids.join(", ") : "";
    const health = item.health || {};
    const healthText = health.status
      ? `, /api/health ${health.status}`
      : health.error
        ? `, /api/health ${health.error}`
        : "";
    return `Port ${item.port}${pids ? ` (pid ${pids}${healthText})` : healthText}`;
  }).join("\n");
}

// Reload the embedded app, cache-busting so a restarted dev server is re-fetched.
function reloadAppFrame() {
  const frame = document.getElementById("appFrame");
  if (!frame) return;
  let url;
  if (appViaProxy) {
    // Proxied (same-origin /<id>/): reload the exact src we loaded. The app owns
    // its own client-side routing behind the folder, so we don't rebuild a route
    // (an absolute route would resolve to the workbench root and load the WB UI).
    url = appFrameSrc || appBaseUrl;
  } else {
    if (!appBaseUrl) return;
    const route = appCurrentRoute || "/";
    try { url = new URL(route, appBaseUrl).href; } catch (_) { url = appBaseUrl; }
  }
  if (!url) return;
  // about:blank first so the browser actually reloads even if the URL is identical.
  frame.src = "about:blank";
  setTimeout(() => { frame.src = url; }, 50);
}

// Poll /api/app/status until the web port is listening, then refresh the iframe.
async function waitForAppThenReload(statusEl, { tries = 40, intervalMs = 1000, logPath = "" } = {}) {
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, intervalMs));
    let up = false;
    try {
      const res = await fetch(projectApiUrl("/api/app/status"));
      up = (await res.json()).up;
    } catch (_) { /* keep polling */ }
    if (up) {
      setAppStatus("loading", "App is back - reloading...");
      // Give the dev server a moment to finish its first build, then reload.
      setTimeout(reloadAppFrame, 800);
      return;
    }
    setAppStatus("loading", `Waiting for the app to come back... (${i + 1}s)${logPath ? ` Log: ${logPath}` : ""}`);
  }
  setAppStatus("failed", `App did not come back - click Refresh to retry.${logPath ? ` Check log: ${logPath}` : ""}`);
}

// Bridge: receive annotation targets from the embedded app. Instead of a
// prompt, open the SAME right-panel annotation editor used for docs — the note
// is saved (with pagePath "app:<route>") and rendered in the same list/markers.
window.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "mde-app-ready") {
    appBridgeReady = true;
    appCurrentRoute = appIframePagePath(data.pagePath || "/");
    const status = document.getElementById("appStatus");
    setAppStatus("loaded", "App connected — click Annotate, then click an element.");
    // The iframe (re)loaded a route — redraw markers for any notes on this page.
    annotationState.listRenderKey = "";
    scheduleAnnotationsRender();
    return;
  }
  if (data.type === "mde-annotate-positions") {
    if (data.pagePath) appCurrentRoute = appIframePagePath(data.pagePath);
    handleAppPositions(Array.isArray(data.positions) ? data.positions : []);
    return;
  }
  if (data.type !== "mde-annotation") return;
  if (!getAnnotationApi() || !data.target) return;
  // Route this note to the app page, not the WB "app" view path.
  appCurrentRoute = appIframePagePath(data.pagePath || appCurrentRoute || "/");
  annotationState.appPagePath = `app:${appCurrentRoute}`;
  openAnnotationEditor(data.target);
  const status = document.getElementById("appStatus");
  setAppStatus(null, `Add a note for <${data.target.tagName}> → see the right panel.`);
});

// ---- Prototype launcher --------------------------------------------------

async function loadPrototype(protoId, options = {}) {
  const historyMode = options.historyMode || "push";
  exitDocEdit({ discard: true });
  currentPath = `prototype/${protoId}`;
  persistCurrentView();
  syncBrowserHistory(currentPath, historyMode);
  document.getElementById("docTitle").textContent = protoId;
  renderBreadcrumb(`prototype/${protoId}/`);
  clearTracePanel();
  loadFileDetails("", { force: true });

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading…</p>`;

  let prototypes;
  try {
    prototypes = await getJson("/api/prototypes");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load prototype info: ${escapeHtml(String(err))}</p>`;
    return;
  }

  let proto = prototypes.find((p) => p.id === protoId);
  if (!proto) {
    doc.innerHTML = `<p class="empty-state">Prototype not found: ${escapeHtml(protoId)}</p>`;
    return;
  }

  if (!proto.built) {
    doc.innerHTML = `<p class="empty-state">Building ${escapeHtml(protoId)}…</p>`;
    try {
      const res = await fetch(projectApiUrl(`/api/prototypes/${encodeURIComponent(protoId)}/build`), { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        proto = { ...proto, built: true };
      } else {
        doc.innerHTML = `<section class="dash-card proto-detail-card"><header class="dash-card-header"><h2 class="dash-card-title">${escapeHtml(protoId)}</h2></header><pre class="proto-output command-output-fail">${escapeHtml(data.output || "Build failed")}</pre></section>`;
        return;
      }
    } catch (err) {
      doc.innerHTML = `<p class="empty-state">Build failed: ${escapeHtml(String(err))}</p>`;
      return;
    }
  }

  doc.innerHTML = renderPrototypeView(proto);
  bindPrototypeActions(doc, proto);
  applyNavSelection();
}

function renderPrototypeView(proto) {
  const builtBadge = proto.built
    ? `<span class="status-ok">✓ built</span>`
    : `<span class="status-missing">○ not built</span>`;
  const openLink = proto.built
    ? `<a href="/prototype/${escapeHtml(proto.plan)}/${escapeHtml(proto.name)}/" target="_blank" class="proto-open-link">Open in browser ↗</a>`
    : `<span class="muted">Build first to open</span>`;

  return `
    <section class="dash-card proto-detail-card">
      <header class="dash-card-header">
        <h2 class="dash-card-title">${escapeHtml(proto.name)}</h2>
        <span class="dash-card-action">${builtBadge}</span>
      </header>
      <div class="dash-subsection">
        <div class="dash-line">${openLink}</div>
      </div>
      <div class="dash-subsection">
        <button class="proto-build-btn command-run-btn" data-proto-id="${escapeHtml(proto.plan)}/${escapeHtml(proto.name)}">
          ${proto.built ? "Rebuild" : "Build"}
        </button>
      </div>
      <pre id="proto-output" class="proto-output"></pre>
    </section>
  `;
}

function bindPrototypeActions(root, proto) {
  const btn = root.querySelector(".proto-build-btn");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const out = root.querySelector("#proto-output");
    btn.disabled = true;
    btn.textContent = "Building…";
    if (out) { out.textContent = "Building…"; out.className = "proto-output"; }
    try {
      const res = await fetch(projectApiUrl(`/api/prototypes/${encodeURIComponent(proto.plan)}/${encodeURIComponent(proto.name)}/build`), { method: "POST" });
      const data = await res.json();
      if (out) {
        out.textContent = data.output || "(no output)";
        out.classList.add(data.ok ? "command-output-ok" : "command-output-fail");
      }
      if (data.ok) loadPrototype(proto.id);  // id = "plan/ui.name"
    } catch (err) {
      if (out) { out.textContent = String(err); out.classList.add("command-output-fail"); }
      btn.disabled = false;
      btn.textContent = proto.built ? "Rebuild" : "Build";
    }
  });
}

// Quick-access "View" card: running app, built prototypes, docs — each shown
// only when available. App/docs URLs are detected server-side (/api/dashboard
// .views); prototypes come from /api/prototypes.

function prettyCategory(slug) {
  // governance → Governance
  // optional-rules → Optional Rules
  // reverse-engineering → Reverse Engineering
  return String(slug || "")
    .split(/[-_]/)
    .map((w) => w ? w[0].toUpperCase() + w.slice(1) : w)
    .join(" ");
}

async function loadRuleCategory(category) {
  exitDocEdit({ discard: true });
  currentPath = null;
  document.getElementById("docTitle").textContent = `Rules · ${prettyCategory(category)}`;
  renderBreadcrumb(`.mde/method/rules/${category}/`);

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading ${escapeHtml(prettyCategory(category))} rules…</p>`;

  let byCat;
  try {
    byCat = await getJson("/api/method/rules");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load rules: ${escapeHtml(String(err))}</p>`;
    return;
  }

  const rules = byCat[category] || [];
  if (!rules.length) {
    doc.innerHTML = `
      <h2 class="category-heading">${escapeHtml(prettyCategory(category))} rules <span class="muted">(0)</span></h2>
      <div class="empty-state">No rules in this category.</div>
    `;
    return;
  }

  const rows = rules.map((r) => `
    <li class="rule-row">
      <a href="#" class="rule-link" data-workbench-file="${escapeHtml(r.path)}">
        <span class="rule-id">${escapeHtml(r.id)}</span>
        <span class="rule-title">${escapeHtml(r.title)}</span>
      </a>
      <span class="rule-status ${escapeHtml((r.status || "").toLowerCase())}">${escapeHtml(r.status || "")}</span>
    </li>
  `).join("");

  doc.innerHTML = `
    <h2 class="category-heading">${escapeHtml(prettyCategory(category))} rules <span class="muted">(${rules.length})</span></h2>
    <p class="category-note muted">Click any rule to read its source file (rendered markdown).</p>
    <ul class="rule-list">${rows}</ul>
  `;

  doc.querySelectorAll("[data-workbench-file]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      loadFile(a.dataset.workbenchFile);
    });
  });
}

// Known-object links + Mermaid rendering — extracted to components/object-links-mermaid.js.
// Dynamically imported and bound once in init() (see loadComponentModules()).
let bindKnownObjectLinks = () => {};
let renderMermaid = () => {};
let loadObject = async () => {};

async function search(q) {
  const box = document.getElementById("searchResults");
  if (!q.trim()) {
    box.innerHTML = "";
    box.classList.remove("open");
    return;
  }
  const scopeSelect = document.getElementById("searchScope");
  const scope = scopeSelect ? scopeSelect.value : "all";
  const rows = await getJson(`/api/search?q=${encodeURIComponent(q)}&scope=${encodeURIComponent(scope)}`);
  box.innerHTML = "";
  if (!rows.length) {
    box.innerHTML = `<div class="result"><em>No matches in scope: ${escapeHtml(scope)}</em></div>`;
    box.classList.add("open");
    return;
  }
  for (const row of rows) {
    const div = el("div", { class: "result" });
    const link = el("a", { href: "#" });
    link.innerHTML = `<strong>${escapeHtml(row.label || row.id)}</strong><small>${escapeHtml(row.type)} · ${escapeHtml(row.file || "")}</small>`;
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (row.type === "file") loadFile(row.file);
      else loadObject(row.id);
      box.classList.remove("open");
    });
    div.appendChild(link);
    box.appendChild(div);
  }
  box.classList.add("open");
}

// escapeHtml(): now provided by services/dom.js.

// Panel inventory visualizer (Level 1): when a rendered doc contains a panel-inventory
// table (one row per panel, with Page / Canvas / Panel / Kind / Source / Purpose / Services),
// show it one page at a time — a page selector plus tidy panel tiles — instead of a wide table.
// Pure client-side enhancement over the table the server already rendered; the table stays the
// source of truth and is kept (collapsed) below.
async function renderPanelInventory(doc, path) {
  // Workbench paths can come from Windows project trees; normalize separators
  // before matching page-spec locations so the custom page renderer still runs.
  const p = String(path || "").replace(/\\/g, "/").toLowerCase();
  const headings = [...doc.querySelectorAll("h1,h2,h3")]
    .map((el) => el.textContent.trim().toLowerCase());
  const isPageSpecDoc = headings.includes("page id") && headings.includes("composition");
  const isPageSpec = /\/ui\/pages\/[^/]+\.md$/.test(p) || isPageSpecDoc;
  if (!isPageSpec && !/ui-catalog\.md$|ui-design-summary\.md$/.test(p)) return;
  // Page screenshots live in the project status payload; fetch it once, lazily,
  // on the first UI view that can actually show them.
  if (!_pageScreenshotsLoaded) {
    _pageScreenshotsLoaded = true;
    const status = await getJson("/api/status/project").catch(() => null);
    _pageScreenshots = (status && !status.indexing && status.ui?.screenshots) || {};
  }
  // At a page spec: render just that one page. Use both the conventional path
  // and the template headings so moved/imported page specs still render.
  if (isPageSpec) { renderSinglePageSpec(doc, path); return; }

  for (const table of doc.querySelectorAll("table")) {
    const heads = [...table.querySelectorAll("thead th, tr:first-child th")]
      .map(th => th.textContent.trim().toLowerCase());
    const col = (name) => heads.findIndex(h => h === name || h.startsWith(name));
    const iPage = col("page");
    const iCanvas = col("canvas"), iKind = col("kind"), iSource = col("source"),
          iRoute = col("route"), iServices = col("services"),
          iPanel = col("panel"), iPurpose = col("purpose"),
          iCapability = col("capability"), iRoles = col("role");
    // Accept either a panel-inventory table (has a Panel column) OR a page-set table
    // (Page + Route/Capability) — both can drive the page menu.
    const hasPanels = iPanel >= 0;
    if (iPage < 0 || (!hasPanels && iRoute < 0 && iCapability < 0)) continue;

    // Split a roles cell ("hr-administrator, manager") into a clean list.
    const splitRoles = (s) => String(s || "").split(/[,/]/).map(r => r.trim()).filter(Boolean);

    // Parse data rows into pages -> panels.
    const pages = new Map();
    for (const tr of table.querySelectorAll("tbody tr, tr")) {
      const cells = [...tr.querySelectorAll("td")].map(td => td.textContent.trim());
      if (!cells.length) continue;
      const page = cells[iPage]; if (!page) continue;
      if (!pages.has(page)) {
        pages.set(page, {
          page, route: iRoute >= 0 ? cells[iRoute] : "",
          capability: iCapability >= 0 ? cells[iCapability] : "",
          roles: iRoles >= 0 ? splitRoles(cells[iRoles]) : [],
          canvas: iCanvas >= 0 ? cells[iCanvas] : "", panels: []
        });
      }
      if (hasPanels) {
        pages.get(page).panels.push({
          panel: cells[iPanel],
          kind: iKind >= 0 ? cells[iKind] : "",
          source: iSource >= 0 ? cells[iSource] : "",
          purpose: iPurpose >= 0 ? cells[iPurpose] : "",
          services: iServices >= 0 ? cells[iServices] : "",
        });
      }
    }
    if (pages.size === 0) continue;

    const list = [...pages.values()];
    const wrap = document.createElement("div");
    wrap.className = "panel-inventory";

    // Panel title = just the entity/source name (strip "Entity:"/"Relationship:" prefix).
    const entityOf = (pn) => {
      const s = String(pn.source || "").replace(/^\s*(entity|view|relationship)\s*:\s*/i, "").trim();
      return s || pn.panel;
    };

    // App menu (derived from the catalog): a flat list of pages grouped by capability.
    // Every page is a real page you navigate to — no fake parent/child nesting.
    // The menu can be filtered by role: a page shows for a role when its Roles list
    // includes that role (navigation only — enforcement stays on entity operations).
    const home = list.findIndex(pg => (pg.route || "").trim() === "/");
    const groups = new Map();
    list.forEach((pg, i) => {
      const cap = (pg.capability || "—").trim();
      if (!groups.has(cap)) groups.set(cap, []);
      groups.get(cap).push(i);
    });
    // All roles across the catalog (for the role filter), only if any page declares roles.
    const allRoles = [...new Set(list.flatMap(pg => pg.roles || []))].sort();
    const pageVisibleFor = (pg, role) => !role || (pg.roles || []).includes(role);

    // Build the nav HTML for a given role filter ("" = all roles).
    const buildNav = (role) => {
      let nav = "";
      if (home >= 0 && pageVisibleFor(list[home], role)) {
        nav += `<button class="pi-nav-item pi-nav-home" data-idx="${home}">
          <span class="pi-nav-name">Home</span><span class="pi-nav-route">/</span></button>`;
      }
      for (const [cap, idxs] of groups) {
        const items = idxs.filter(i => i !== home && pageVisibleFor(list[i], role));
        if (!items.length) continue;
        nav += `<div class="pi-nav-group">${escapeHtml(cap)}</div>`;
        for (const i of items) {
          const pg = list[i];
          nav += `<button class="pi-nav-item" data-idx="${i}">
            <span class="pi-nav-name">${escapeHtml((pg.page || "").replace(/\.md$/, ""))}</span>
            ${pg.route ? `<span class="pi-nav-route">${escapeHtml(pg.route)}</span>` : ""}
          </button>`;
        }
      }
      return nav || `<div class="pi-nav-empty">No pages for this role.</div>`;
    };

    const roleFilter = allRoles.length
      ? `<select class="pi-role-filter"><option value="">All roles</option>${
          allRoles.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("")
        }</select>`
      : "";

    wrap.innerHTML = `
      <div class="pi-rendered-badge">◳ Rendered view — app menu &amp; pages derived from the catalog below, not the file itself</div>
      <div class="pi-layout">
        <nav class="pi-nav">
          <div class="pi-nav-title">App Menu</div>
          ${roleFilter ? `<div class="pi-nav-role">View as: ${roleFilter}</div>` : ""}
          <div class="pi-nav-list">${buildNav("")}</div>
        </nav>
        <div class="pi-stage"></div>
      </div>`;

    const stage = wrap.querySelector(".pi-stage");
    const draw = (idx) => {
      const pg = list[idx];
      const fld = (k, v) => v ? `<span class="pi-fld"><span class="pi-fld-k">${k}:</span> ${escapeHtml(v)}</span>` : "";
      const kindLabel = (k) => {
        const v = String(k || "").toLowerCase();
        if (v.startsWith("list")) return "List panel";
        if (v.startsWith("detail")) return "Detail panel";
        return k ? `${k} panel` : "Panel";
      };
      const rows = pg.panels.map(pn => {
        const ref = /reference/i.test(pn.purpose);
        const badge = ref ? "R" : "M";
        const cls = ref ? "pi-ref" : "pi-maint";
        return `<div class="pi-panel ${cls}">
          <span class="pi-badge ${cls}">${badge}</span>
          <span class="pi-panel-name">${escapeHtml(entityOf(pn))}
            <span class="pi-panel-kind">${escapeHtml(kindLabel(pn.kind))}</span></span>
          <div class="pi-fields">
            ${fld("Purpose", pn.purpose)}
            ${fld("Services", pn.services)}
          </div>
        </div>`;
      }).join("");
      stage.innerHTML = `
        <div class="pi-page">
          <div class="pi-page-head">
            <span class="pi-hd"><span class="pi-hd-k">Page:</span> ${escapeHtml((pg.page || "").replace(/\.md$/, ""))}</span>
            <span class="pi-sep">|</span>
            <span class="pi-hd"><span class="pi-hd-k">Canvas:</span> ${escapeHtml(pg.canvas || "—")}</span>
            ${pg.route ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Route:</span> <code>${escapeHtml(pg.route)}</code></span>` : ""}
            ${(pg.roles && pg.roles.length) ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Roles:</span> ${escapeHtml(pg.roles.join(", "))}</span>` : ""}
          </div>
          ${pageScreenshotHtml(pg.page)}
          <div class="pi-panels">${rows || `<div class="pi-pageset-note">Page-set view — panel detail appears once the panel inventory is generated.${pg.capability ? ` Capability: <b>${escapeHtml(pg.capability)}</b>.` : ""}</div>`}</div>
        </div>`;
    };

    // (Re)bind menu clicks; called after the nav list is (re)built by the role filter.
    const navList = wrap.querySelector(".pi-nav-list");
    const bindNav = () => {
      const navBtns = [...navList.querySelectorAll(".pi-nav-item")];
      navBtns.forEach(btn => {
        btn.addEventListener("click", () => {
          navBtns.forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          draw(+btn.dataset.idx);
        });
      });
      if (navBtns[0]) {
        navBtns[0].classList.add("active");
        draw(+navBtns[0].dataset.idx);
      }
      return navBtns.length;
    };
    bindNav();

    // Role filter: rebuild the menu for the chosen role, then re-bind + reset selection.
    const roleSel = wrap.querySelector(".pi-role-filter");
    if (roleSel) {
      roleSel.addEventListener("change", () => {
        navList.innerHTML = buildNav(roleSel.value);
        if (!bindNav()) stage.innerHTML = `<div class="pi-pageset-note">No pages for <b>${escapeHtml(roleSel.value)}</b>.</div>`;
      });
    }

    // Keep the raw table available but collapsed, as the source of truth.
    const details = document.createElement("details");
    details.className = "pi-raw";
    const sum = document.createElement("summary");
    sum.textContent = "Full panel inventory (table)";
    details.appendChild(sum);
    table.replaceWith(wrap);
    wrap.after(details);
    details.appendChild(table);
  }
}

// At a page spec: render just that one page from its ## Composition YAML + metadata.
// Pure client-side enhancement over the rendered markdown; the raw doc stays below.
function renderSinglePageSpec(doc, path) {
  // Find a heading element whose text matches (case-insensitive).
  const headingEl = (name) => [...doc.querySelectorAll("h1,h2,h3")].find(
    el => el.textContent.trim().toLowerCase() === name);
  // Read the text under a heading (first <p>/<li> after it).
  const headText = (name) => {
    const h = headingEl(name);
    if (!h) return "";
    let n = h.nextElementSibling;
    while (n && !/^(P|UL|OL)$/.test(n.tagName)) n = n.nextElementSibling;
    return n ? n.textContent.trim() : "";
  };
  // Grab the first <table>/<ul>/<ol> following a heading, as HTML, until the next heading.
  const sectionBlock = (name, tags) => {
    const h = headingEl(name);
    if (!h) return "";
    let n = h.nextElementSibling;
    while (n && !/^H[1-3]$/.test(n.tagName)) {
      if (tags.includes(n.tagName)) return n.outerHTML;
      n = n.nextElementSibling;
    }
    return "";
  };
  // A collapsible card wrapping a section's content, only when content exists.
  const card = (title, html) => html
    ? `<div class="pi-sec"><div class="pi-sec-head">${escapeHtml(title)}</div><div class="pi-sec-body">${html}</div></div>`
    : "";
  // Gather the Composition source text — tolerant of how it was authored. Prefer the
  // first fenced code block (canonical YAML), but fall back to the plain text under the
  // "## Composition" heading (some specs author it as prose / bold labels / bullets, not
  // a code block). Parse whichever we find with flexible matchers.
  const compositionText = () => {
    const code = doc.querySelector("pre code, pre");
    if (code && /canvas|panel/i.test(code.textContent)) return code.textContent;
    // Fall back: concatenate the rendered text of everything under "## Composition"
    // up to the next heading of the same/higher level.
    const h = [...doc.querySelectorAll("h1,h2,h3")].find(
      el => el.textContent.trim().toLowerCase() === "composition");
    if (!h) return "";
    const stop = h.tagName; // collect siblings until we hit another H1/H2/H3
    let n = h.nextElementSibling, out = [];
    while (n && !(/^H[1-3]$/.test(n.tagName) && n.tagName <= stop)) {
      out.push(n.innerText !== undefined ? n.innerText : n.textContent);
      n = n.nextElementSibling;
    }
    return out.join("\n");
  };
  const src = compositionText();
  if (!/canvas|panel/i.test(src)) return; // not a composition page

  // Flexible parse: accept both the canonical YAML (`- type:`, `- source:`, `kind:`) and
  // the prose form (`**Canvas:** X` / `type: X`, `**Panel: Name**`, `- panelType:`,
  // `- source:`, `- purpose:`, `- services:`, `- operations:`). A panel may also be
  // introduced by its `source:`/`- source:` line alone.
  const canvases = [];
  let curCanvas = null, curPanel = null;
  let namedPanels = false; // true once any explicit "Panel: ..." header is seen (prose format)
  const ensureCanvas = (type) => { curCanvas = { type: (type || "Canvas").trim(), panels: [] }; canvases.push(curCanvas); curPanel = null; };
  const startPanel = (name, source, named) => {
    if (!curCanvas) ensureCanvas("Canvas");
    curPanel = { name: (name || "").trim(), source: (source || name || "").trim() };
    curCanvas.panels.push(curPanel);
    if (named) namedPanels = true;
  };
  const stripBullet = (s) => s.replace(/^\s*[-*]\s*/, "");
  const canvasFor = (type) => {
    const name = (type || "Canvas").trim();
    let canvas = canvases.find((item) => item.type === name);
    if (!canvas) {
      canvas = { type: name, panels: [] };
      canvases.push(canvas);
    }
    return canvas;
  };
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.replace(/\t/g, "  ").replace(/\*\*/g, "").trim();
    if (!line) continue;
    let m;
    // Canvas: "**Canvas:** MultiPanel", "Canvas: X", "type: X", or "- type: X"
    if ((m = line.match(/^(?:-\s*)?(?:canvas|type)\s*:\s*(.+)$/i))) { ensureCanvas(m[1]); continue; }
    // Panel header (prose form): "Panel: Name" — owns every attribute line until the next header.
    if ((m = line.match(/^panel\s*:?\s*(.+)$/i)) && !/^panel\s*type/i.test(line)) { startPanel(m[1], "", true); continue; }
    // source line. In the prose form (named panels), it just sets the current panel's source —
    // never starts a new one. In the canonical YAML form (no "Panel:" headers), `- source:` is
    // what introduces each panel.
    if ((m = stripBullet(line).match(/^source\s*:\s*(.+)$/i))) {
      if (namedPanels) { if (curPanel) curPanel.source = m[1].trim(); }
      else startPanel("", m[1], false);
      continue;
    }
    // Panel attributes (bulleted or plain): kind/panelType/purpose/services/operations
    if (curPanel && (m = stripBullet(line).match(/^(kind|paneltype|purpose|services|operations)\s*:\s*(.+)$/i))) {
      const key = m[1].toLowerCase() === "paneltype" ? "kind" : m[1].toLowerCase();
      curPanel[key] = m[2].replace(/^\[|\]$/g, "").trim();
    }
  }
  const compositionTable = (() => {
    const h = headingEl("composition");
    if (!h) return null;
    let n = h.nextElementSibling;
    while (n && !/^H[1-3]$/.test(n.tagName)) {
      if (n.tagName === "TABLE") return n;
      n = n.nextElementSibling;
    }
    return null;
  })();
  if (compositionTable) {
    // Demo page specs use a composition table instead of fenced YAML; parse
    // that table so the same custom page renderer works for both formats.
    const heads = [...compositionTable.querySelectorAll("thead th, tr:first-child th")]
      .map((th) => th.textContent.trim().toLowerCase());
    const col = (name) => heads.findIndex((h) => h === name || h.startsWith(name));
    const iCanvas = col("canvas");
    const iPanel = col("panel");
    const iKind = col("panel type");
    const iSource = col("source");
    const iPurpose = col("purpose");
    const iServices = col("services");
    for (const tr of compositionTable.querySelectorAll("tbody tr")) {
      const cells = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim());
      if (!cells.length) continue;
      const panelName = iPanel >= 0 ? cells[iPanel] : "";
      const source = iSource >= 0 ? cells[iSource] : "";
      if (!panelName && !source) continue;
      canvasFor(iCanvas >= 0 ? cells[iCanvas] : "").panels.push({
        name: panelName,
        source,
        kind: iKind >= 0 ? cells[iKind] : "",
        purpose: iPurpose >= 0 ? cells[iPurpose] : "",
        services: iServices >= 0 ? cells[iServices] : "",
      });
    }
  }
  // Drop empty placeholder canvases that ended up with no panels.
  for (let i = canvases.length - 1; i >= 0; i--) if (!canvases[i].panels.length) canvases.splice(i, 1);
  if (!canvases.length) return;

  const pageTitle = doc.querySelector("h1")?.textContent?.trim() || "";
  const pageId = headText("page id") || pageTitle || (path.split(/[\\/]/).pop() || "").replace(/\.md$/, "");
  const capability = headText("capability");
  const actor = headText("primary actor");
  const roles = headText("roles");
  const entityOf = (s) => String(s || "").replace(/^\s*(entity|view|relationship)\s*:\s*/i, "").trim();
  const kindLabel = (k) => { const v = String(k || "").toLowerCase(); return v.startsWith("list") ? "List panel" : v.startsWith("detail") ? "Detail panel" : (k ? `${k} panel` : "Panel"); };
  const fld = (k, v) => v ? `<span class="pi-fld"><span class="pi-fld-k">${k}:</span> ${escapeHtml(v)}</span>` : "";

  const canvasHtml = canvases.map(cv => {
    const panels = cv.panels.map(pn => {
      const ref = /reference/i.test(pn.purpose || "");
      const cls = ref ? "pi-ref" : "pi-maint";
      const label = (pn.name && pn.name.trim()) ? pn.name.trim() : entityOf(pn.source);
      return `<div class="pi-panel ${cls}">
        <span class="pi-badge ${cls}">${ref ? "R" : "M"}</span>
        <span class="pi-panel-name">${escapeHtml(label)}
          <span class="pi-panel-kind">${escapeHtml(kindLabel(pn.kind))}</span></span>
        <div class="pi-fields">
          ${fld("Purpose", pn.purpose)}
          ${fld("Services", pn.services)}
          ${fld("Operations", pn.operations)}
        </div>
      </div>`;
    }).join("");
    return `<div class="pi-canvas"><div class="pi-canvas-head">Canvas: <b>${escapeHtml(cv.type)}</b></div>
      <div class="pi-panels">${panels || '<div class="muted">no panels</div>'}</div></div>`;
  }).join("");

  // Pull the descriptive sections so the visual covers most of the page spec, not just composition.
  const purpose = headText("purpose");
  const intent = headText("intent");
  const context = sectionBlock("page context", ["TABLE"]);
  const dataCovered = sectionBlock("data covered", ["TABLE"]);
  const useCases = sectionBlock("supported use cases", ["UL", "OL"]);
  const actions = sectionBlock("actions", ["TABLE", "UL", "OL"]);
  const filters = sectionBlock("filters / search", ["TABLE", "UL", "OL"]) || sectionBlock("filters", ["TABLE", "UL", "OL"]);
  const validation = sectionBlock("validation and business rules", ["TABLE", "UL", "OL"]);
  const states = sectionBlock("page states", ["UL", "OL"]);
  const navIn = sectionBlock("navigation in", ["TABLE"]);
  const navOut = sectionBlock("navigation out", ["TABLE"]);
  const navigation = sectionBlock("navigation", ["TABLE", "UL", "OL"]);

  const wrap = document.createElement("div");
  wrap.className = "panel-inventory";
  wrap.innerHTML = `
    <div class="pi-rendered-badge">◳ Rendered view — this page, derived from the spec below</div>
    <div class="pi-page">
      <div class="pi-page-head">
        <span class="pi-hd"><span class="pi-hd-k">Page:</span> ${escapeHtml(pageId)}</span>
        ${capability ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Capability:</span> ${escapeHtml(capability)}</span>` : ""}
        ${roles ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Roles:</span> ${escapeHtml(roles)}</span>` : (actor ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Actor:</span> ${escapeHtml(actor)}</span>` : "")}
      </div>
      ${purpose ? `<div class="pi-purpose">${escapeHtml(purpose)}${intent && intent !== purpose ? ` <span class="pi-intent">${escapeHtml(intent)}</span>` : ""}</div>` : ""}
      ${card("Page Context", context)}
      ${canvasHtml}
      ${card("Data Covered", dataCovered)}
      ${card("Actions", actions)}
      ${card("Filters / Search", filters)}
      ${card("Validation & Rules", validation)}
      ${card("Page States", states)}
      ${card("Supported Use Cases", useCases)}
      ${navigation ? card("Navigation", navigation) : ""}
      ${(navIn || navOut) ? `<div class="pi-nav-flow">${card("Navigation In", navIn)}${card("Navigation Out", navOut)}</div>` : ""}
    </div>`;

  // Insert the rendered view at the top; keep the full spec below in a collapsed details.
  const container = doc.firstElementChild ? doc : doc;
  const details = document.createElement("details");
  details.className = "pi-raw";
  const sum = document.createElement("summary");
  sum.textContent = "Full page spec";
  details.appendChild(sum);
  // Move existing rendered content into the details, then show the wrap on top.
  while (doc.firstChild) details.appendChild(doc.firstChild);
  doc.appendChild(wrap);
  doc.appendChild(details);
}

async function checkVersion() {
  const data = await getJson("/api/version");
  if (data && data.version !== undefined) {
    setIndexStatus({ version: data.version, indexing: false });
  }
  // Shows which app.json this server actually loaded — easy to lose track of when running the
  // workbench against a non-default --app= (a stale process, the wrong sample), which looks identical to
  // "my edit isn't taking effect" until you check what's really being served.
  const tag = document.getElementById("appConfigPathTag");
  if (tag && data && data.appConfigPath) {
    tag.textContent = data.appConfigPath;
    tag.title = data.appConfigPath;
  }
}

function normalizeImpactStatus(status) {
  const value = String(status || "").toLowerCase();
  if (
    value === "added" ||
    value === "deleted" ||
    value === "modified" ||
    value === "added-modified" ||
    value === "added-deleted" ||
    value === "modified-deleted" ||
    value === "added-modified-deleted"
  ) return value;
  return "modified";
}

function normalizeImpactDetail(detail) {
  const raw = detail && typeof detail === "object" ? detail : {};
  const status = normalizeImpactStatus(raw.status);
  return {
    status,
    additions: Number(raw.additions) || 0,
    deletions: Number(raw.deletions) || 0,
    diffLines: Array.isArray(raw.diffLines) ? raw.diffLines.map((line) => String(line)) : [],
  };
}

function impactStatusForPath(path) {
  const normalized = normalizeNavPath(path);
  return activePlanImpactStatuses.get(normalized) || (activePlanImpactedFiles.has(normalized) ? "modified" : "");
}

function impactDetailForPath(path) {
  const normalized = normalizeNavPath(path);
  return activePlanImpactDetails.get(normalized) || (impactStatusForPath(path) ? { status: impactStatusForPath(path), additions: 0, deletions: 0 } : null);
}

function impactChangeSummary(detail) {
  if (!detail || !String(detail.status || "").includes("modified")) return "";
  if (!detail.additions && !detail.deletions) return "";
  return `+${detail.additions} -${detail.deletions}`;
}

function impactStatusLabel(status) {
  const normalized = normalizeImpactStatus(status);
  return normalized.split("-").map((part) => {
    if (part === "added") return "Added";
    if (part === "deleted") return "Deleted";
    return "Modified";
  }).join("/");
}

function renderImpactDiffPreview(detail, options = {}) {
  if (!detail || detail.status !== "modified" || !Array.isArray(detail.diffLines) || !detail.diffLines.length) return null;
  const preview = el("section", { class: options.panel ? "plan-impact-diff plan-impact-diff-panel" : "plan-impact-diff" });
  if (options.panel) {
    const title = impactChangeSummary(detail) ? `Plan changes ${impactChangeSummary(detail)}` : "Plan changes";
    preview.appendChild(el("div", { class: "plan-impact-diff-title", text: title }));
  }
  for (const line of detail.diffLines.slice(0, 80)) {
    let cls = "plan-impact-diff-context";
    if (line.startsWith("+")) cls = "plan-impact-diff-add";
    else if (line.startsWith("-")) cls = "plan-impact-diff-del";
    else if (line.startsWith("@@")) cls = "plan-impact-diff-hunk";
    preview.appendChild(el("div", { class: `plan-impact-diff-line ${cls}`, text: line }));
  }
  return preview;
}

async function reloadCurrentView(options = {}) {
  const historyMode = options.historyMode || "replace";
  const normalized = normalizeNavPath(currentPath);
  if (!normalized) {
    await loadHome({ historyMode });
    return;
  }
  if (normalized === "app") {
    await loadApp({ historyMode });
    return;
  }
  if (normalized === "__types__") {
    await loadTypesView({ historyMode });
    return;
  }
  if (normalized === "__tags__") {
    await loadTagsView({ historyMode });
    return;
  }
  if (normalized === "__graph__") {
    await loadGraphView({ historyMode });
    return;
  }
  if (normalized === "__timeline__") {
    await loadTimelineView({ historyMode });
    return;
  }
  if (normalized === "__current__") {
    await loadCurrentChangesView({ historyMode });
    return;
  }
  if (normalized === "__annotations__") {
    await loadAnnotationsView({ historyMode });
    return;
  }
  if (normalized === "__releases__") {
    await loadReleasesView({ historyMode });
    return;
  }
  if (normalized === "__git-issues__") {
    await loadGitIssuesView({ historyMode });
    return;
  }
  const workItemMatch = /^__work-item__([a-z-]+)__(.+)__$/.exec(normalized);
  if (workItemMatch) {
    const [, kind, id] = workItemMatch;
    await openWorkTreeItemDetail(kind, id);
    return;
  }
  if (normalized.startsWith("prototype/")) {
    await loadPrototype(normalized.slice("prototype/".length), { historyMode });
    return;
  }
  await loadFile(currentPath, { historyMode });
}

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const searchBoxEl = document.getElementById("searchBox");
if (searchBoxEl) {
  searchBoxEl.addEventListener("input", debounce((e) => {
    search(e.target.value);
  }, 200));
  searchBoxEl.addEventListener("focus", () => {
    if (searchBoxEl.value.trim()) {
      document.getElementById("searchResults").classList.add("open");
    }
  });
}

const searchScopeEl = document.getElementById("searchScope");
if (searchScopeEl) {
  searchScopeEl.addEventListener("change", () => {
    const q = (searchBoxEl && searchBoxEl.value) || "";
    if (q.trim()) search(q);
  });
}

// Close the search results dropdown when clicking outside the header search area.
document.addEventListener("click", (e) => {
  const wrap = document.querySelector(".header-search");
  const box = document.getElementById("searchResults");
  if (!wrap || !box) return;
  if (!wrap.contains(e.target)) box.classList.remove("open");
});

// Nav/right-panel collapse + resize chrome — extracted to components/layout-controls.js.
// Dynamically imported and bound once in init() (see loadComponentModules()).
let initNavToggle = () => {};
let initPanelControls = () => {};


const RIGHT_TAB_KEY = "mde-workbench:right-tab";

function setRightTab(tabId) {
  const tabs = document.querySelectorAll("[data-right-tab]");
  const panes = document.querySelectorAll("[data-right-pane]");
  if (!tabs.length) return;
  let resolved = tabId;
  // A tab that exists but is currently hidden by data-menu-scope (e.g.
  // "timeline" while Knowledge mode is active) is not a real option right
  // now — fall back the same as a genuinely nonexistent tab id, rather than
  // silently activating a tab button the user can't even see/click.
  const matchingTab = [...tabs].find((t) => t.dataset.rightTab === resolved);
  if (!matchingTab || matchingTab.hidden) resolved = "details";
  tabs.forEach((tab) => {
    const active = tab.dataset.rightTab === resolved;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  panes.forEach((pane) => {
    pane.hidden = pane.dataset.rightPane !== resolved;
  });
  try { localStorage.setItem(RIGHT_TAB_KEY, resolved); } catch (_) { /* ignore */ }
  if (resolved === "details") {
    loadFileDetails(normalizeNavPath(currentPath || ""));
  } else if (resolved === "system") {
    loadSystemInfo();
  }
}

// System tab (setSystemTabRecord/loadSystemInfo/renderSystemTabNotes) — extracted to
// components/system-tab.js. setSystemTabRecord is re-exposed here since it's injected into
// entity-data-view.js's init(deps) the same reverse-binding way ai-assist.js's
// setAssistContext is; loadSystemInfo is re-exposed since setRightTab (right below, staying
// in app.js) calls it directly when switching to the System tab.
let setSystemTabRecord = () => {};
let loadSystemInfo = () => {};


function initRightTabs() {
  const tabs = document.querySelectorAll("[data-right-tab]");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => setRightTab(tab.dataset.rightTab));
  });
  let stored = "details";
  try { stored = localStorage.getItem(RIGHT_TAB_KEY) || "details"; } catch (_) { /* ignore */ }
  setRightTab(stored);
}

const REVIEW_STATUSES = ["Not reviewed", "Looks correct", "Needs change", "Needs clarification", "Not applicable"];
const REVIEW_STATUS_ICONS = {
  "Not reviewed": "○",
  "Looks correct": "✓",
  "Needs change": "!",
  "Needs clarification": "?",
  "Not applicable": "—",
};

// Annotations feature (element-anchored comments, editor, markers, screenshot capture) —
// moved to views/annotations.js.
let annotationState = { annotations: [], mode: false, editing: null, editingAnnotationId: null, appPagePath: null };
let fetchAnnotations = async () => {};
let renderAnnotationsForPage = () => {};
let scheduleAnnotationsRender = () => {};
let handleAppPositions = () => {};
let focusAnnotation = async () => {};
let openAnnotationContext = async () => {};
let openAnnotationEditor = () => {};
let annotationPagePath = () => "";
let getAnnotationApi = () => null;


// Review sessions (status/note per page, header picker, create/edit dialog, inline diff)
// — moved to views/review.js.
let fetchReviewList = async () => {};
let renderReviewPickerHeader = () => {};
let initReviewPickerHeader = () => {};
let showActiveReview = () => {};
let hideActiveReview = () => {};
let loadPageReviewIntoForm = () => {};
let updatePageReviewNav = () => {};
let savePageReview = () => {};
let openReview = async () => {};
let deleteReview = async () => {};
let editReview = async () => {};
let setReviewLifecycleStatus = async () => {};
let showReviewCreateForm = async () => {};
let initReviewWidgets = () => {};
let restoreActiveReviewFromStorage = async () => {};
// AI Assist panel + current-user popover — extracted to components/ai-assist.js. Bound once
// in init() (see loadComponentModules()); setAssistContext is re-exposed here since app.js's
// own loadFile() (and every extracted view module) calls it directly, same reverse-binding
// shape as router.js's bindRouter but for a function this file needs handed back to it.
let setAssistContext = () => {};
let initAiAssist = () => {};
let initCurrentUser = () => {};


// "Create Pull Request Package": stages + commits the CURRENT working-tree
// diff (git status), locally only. Deliberately distinct from Review
// Sessions, which compare any two existing commits — a package is the
// pre-commit side of the workflow, a review is the post-commit side. Once a
// package is committed, its new commit composes naturally as a review's
// target (parent commit as baseline) via the "Open as Review" shortcut.
const prPackageState = { files: [] };

function vcsApiUrl(suffix = "") {
  return projectApiUrl("/api/vcs" + suffix);
}

// Reuses reviews.py's SCOPE_ROOTS keys so a package's files map onto the
// same scope vocabulary a review session understands.
const PR_PACKAGE_SCOPE_ROOTS = {
  requirements: "specs/requirements",
  architecture: "specs/architecture",
  design: "specs/design",
  app: "app",
};

function scopesForPaths(paths) {
  const scopes = new Set();
  for (const p of paths) {
    for (const [scope, root] of Object.entries(PR_PACKAGE_SCOPE_ROOTS)) {
      if (p === root || p.startsWith(root + "/")) scopes.add(scope);
    }
  }
  return [...scopes];
}

// Keeps prPackageState.files/lastPackage current -- consumed by
// showPrPackageDialog()'s rendering below. The old "Git changes" section in
// the Trace tab (its own summary display + "Create Pull Request Package"
// button) was removed; that trigger now lives only on the Timeline tab
// ("data-timeline-package"), and the summary text moved into the Details
// tab's Git section (see loadDetailsPrPackageSummary, an independent fetch
// of the same GET /api/vcs/status data).
async function refreshPrPackageSummary() {
  let data;
  try {
    data = await getJson(vcsApiUrl("/status"));
  } catch (err) {
    return;
  }
  if (!data.available) return;
  prPackageState.files = data.files || [];
  prPackageState.lastPackage = data.lastPackage || null;
}

// Renders the package's file list in the same visual language as an active
// Review's tree (review-list rows + a review-progress-style summary line,
// review-changed-icon for the changed-since-marker dot) instead of a
// bespoke checkbox widget — packaging your own changes and reviewing
// someone else's use the same "list of files with status" pattern.
function renderPrPackageFiles() {
  const container = document.getElementById("prPackageFiles");
  if (!container) return;
  if (!prPackageState.files.length) {
    container.innerHTML = `<p class="review-list-empty">No changes since the last package.</p>`;
    return;
  }
  const committedCount = prPackageState.files.filter((f) => f.alreadyCommitted).length;
  const progress = committedCount
    ? `${prPackageState.files.length} file(s) · ${committedCount} already committed`
    : `${prPackageState.files.length} file(s)`;
  container.innerHTML = `
    <div class="review-progress">${escapeHtml(progress)}</div>
    <ul class="review-list pr-package-list">
      ${prPackageState.files.map((f) => `
        <li>
          <label class="review-list-item pr-package-list-item">
            <input type="checkbox" checked class="pr-package-checkbox" data-pr-package-path="${escapeHtml(f.path)}" data-pr-package-committed="${f.alreadyCommitted ? "1" : ""}">
            <span class="review-list-title">${escapeHtml(f.path)}</span>
            <span class="review-list-meta">
              ${escapeHtml(f.label)}
              ${f.alreadyCommitted ? `<span class="review-changed-icon" title="Already committed since the last package">●</span> already committed` : ""}
            </span>
          </label>
        </li>`).join("")}
    </ul>`;
}

async function showPrPackageDialog() {
  await refreshPrPackageSummary();
  renderPrPackageFiles();
  const errorEl = document.getElementById("prPackageError");
  if (errorEl) errorEl.hidden = true;
  const messageField = document.getElementById("prPackageMessage");
  if (messageField) messageField.value = "";
  const dialog = document.getElementById("prPackageDialog");
  if (dialog && typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
}

function hidePrPackageDialog() {
  const dialog = document.getElementById("prPackageDialog");
  if (dialog && dialog.open) dialog.close();
}

async function submitPrPackage() {
  const selectedEls = [...document.querySelectorAll("[data-pr-package-path]:checked")];
  const selected = selectedEls.map((el) => el.dataset.prPackagePath);
  const hasUncommitted = selectedEls.some((el) => !el.dataset.prPackageCommitted);
  const message = document.getElementById("prPackageMessage")?.value.trim() || "";
  const errorEl = document.getElementById("prPackageError");
  if (!selected.length) {
    if (errorEl) { errorEl.textContent = "Select at least one file."; errorEl.hidden = false; }
    return;
  }
  // A message is only required when there's something new to commit — a
  // package consisting entirely of already-committed files just advances
  // the marker, and doesn't create a new commit to write a message for.
  if (hasUncommitted && !message) {
    if (errorEl) { errorEl.textContent = "A commit message is required for the uncommitted files."; errorEl.hidden = false; }
    return;
  }
  let data;
  try {
    const res = await fetch(vcsApiUrl("/commit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths: selected, message }),
    });
    data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (errorEl) { errorEl.textContent = data.error || "Commit failed."; errorEl.hidden = false; }
      return;
    }
  } catch (err) {
    if (errorEl) { errorEl.textContent = String(err); errorEl.hidden = false; }
    return;
  }

  hidePrPackageDialog();
  await refreshPrPackageSummary();
  showPrPackageDone(data);
}

function showPrPackageDone(data) {
  const summaryEl = document.getElementById("prPackageDoneSummary");
  if (summaryEl) {
    summaryEl.textContent = data.committed
      ? `Committed ${data.paths.length} file(s) as ${data.commitHash || "?"}: "${data.message}"`
      : `Packaged ${data.paths.length} already-committed file(s) up to ${data.commitHash || "?"} — no new commit was needed.`;
  }
  const dialog = document.getElementById("prPackageDoneDialog");
  if (dialog) {
    dialog.dataset.commitHash = data.commitHash || "";
    dialog.dataset.parentHash = data.parentHash || "";
    dialog.dataset.message = data.message || "";
    dialog.dataset.paths = JSON.stringify(data.paths || []);
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
  }
}

function hidePrPackageDone() {
  const dialog = document.getElementById("prPackageDoneDialog");
  if (dialog && dialog.open) dialog.close();
}

// Opens the just-committed package as a Review: baseline = the parent
// commit, target = the new commit, scope = whatever the packaged files'
// top-level folders map onto in reviews.py's SCOPE_ROOTS.
async function openPrPackageAsReview() {
  const dialog = document.getElementById("prPackageDoneDialog");
  if (!dialog) return;
  const parentHash = dialog.dataset.parentHash || "";
  const commitHash = dialog.dataset.commitHash || "";
  const message = dialog.dataset.message || "";
  const paths = JSON.parse(dialog.dataset.paths || "[]");
  hidePrPackageDone();

  const scope = scopesForPaths(paths);
  await showReviewCreateForm({
    title: message.split("\n")[0].slice(0, 80) || "Pull request package",
    scope: scope.length ? scope : ["app"],
    baselineCommit: parentHash,
    targetCommit: commitHash,
  });
}

// Annotations DOM wiring (initAnnotations) and mode toggle — moved to views/annotations.js.
let initAnnotations = async () => {};

// notes.txt "need app level modes to manage those buttons and tabs": three server-configured
// booleans (specMode/dataMode/designEditorMode, see main.js's uiModes) applied as data-* attrs
// on <body> so CSS hides the gated elements declaratively (see style.css's [data-*-mode="off"]
// rules) instead of each button/tab site re-checking a flag in its own render code — also avoids
// re-introducing the [hidden]-vs-class-display specificity trap this codebase keeps hitting,
// since these are plain attribute-selector CSS rules with no competing JS-set `hidden` property.
async function applyUiModes() {
  let modes;
  try { modes = await getJson("/api/ui-modes"); } catch { return; }
  document.body.dataset.specMode = modes.specMode === false ? "off" : "on";
  document.body.dataset.dataMode = modes.dataMode === false ? "off" : "on";
  document.body.dataset.designEditorMode = modes.designEditorMode === false ? "off" : "on";
}

(async function init() {
  try {
    await loadSharedModules();
    await loadComponentModules();
    await loadViewModules();
    await applyUiModes();
    initThemeToggle();
    initNavToggle();
    initCurrentUser();
    initAiAssist();
    initPanelControls();
    initWorkTreeFolders();
    initReviewPickerHeader();
    initReviewWidgets();
    await initAnnotations();
    await restoreActiveReviewFromStorage();
    const treeContainer = getTreeScrollContainer();
    if (treeContainer) {
      treeContainer.addEventListener("scroll", () => saveTreeViewport(), { passive: true });
    }
    // _changedFiles is no longer restored from sessionStorage on load (there used to be a
    // loadStoredChangedFiles()/saveChangedFiles() pair here): sessionStorage only clears on tab
    // close, so a Workbench tab left open for days (or longer) kept accumulating every file ever
    // changed across that whole span, with nothing to ever expire an entry short of the one
    // manual "Refresh" button click — "Changed files" is meant to mean "changed while I've been
    // watching", not "changed at any point since this tab was first opened, however long ago."
    // Every fresh page load now starts this list genuinely empty; it's populated only by live SSE
    // "changed" events (connectSSE below) from that point on.
    connectSSE();  // connect before any awaits so we never miss the rebuilt event
    await loadTree();
    const urlPath = currentUrlViewPath();
    if (urlPath) {
      // A URL view path can point at a file that no longer exists (stale bookmark, a
      // different project, a fresh init) — loading it 404s. Do NOT let that fatally blank
      // the workbench ("Init error: Not Found"); fall back to the dashboard instead. This is
      // the ONLY place a stale URL/stored path is trusted at all — restoreOrReloadCurrentView's
      // own failure path (used on every later SSE rebuild) deliberately does NOT re-consult the
      // URL or sessionStorage on a transient reload failure, since by then they can be stale
      // and unrelated to whatever page is actually on screen (see its own comment).
      currentPath = urlPath;
      try {
        await reloadCurrentView({ historyMode: "replace" });
      } catch (err) {
        console.warn("[workbench] init: URL view failed, falling back to home", urlPath, err);
        await loadLandingPage();
      }
    } else {
      // No ?path= in the URL means this load is a fresh entry into the
      // project (via the picker, or a bookmark to the bare project URL) —
      // NOT a mid-session refresh, since every navigation pushes its path
      // into the URL (see syncBrowserHistory), so a real refresh always
      // lands in the `if (urlPath)` branch above instead. A fresh entry
      // always lands on the project's configured landing page, ignoring
      // whatever page was last viewed in this browser tab's session.
      await loadLandingPage();
    }
    workbenchInitialized = true;
    // If auto-pilot is running (a detached loop survives page refresh), land back on the
    // run monitor rather than the dashboard — so refreshing doesn't "lose" the run view.
    try {
      const onDashboard = !normalizeNavPath(currentPath);
      if (onDashboard && !currentUrlViewPath()) {
        const rs = await getJson("/api/setup/run-status");
        if (rs && (rs.running || rs.now)) openRunPanel();
      }
    } catch { /* ignore */ }
    await checkVersion();
  } catch (err) {
    console.error("[workbench] init: FAILED", err);
    // Report without wiping a tree that already loaded — the rest of the Workbench stays usable.
    const root = document.getElementById("tree");
    if (root && !root.querySelector(".folder, .file-row")) root.innerHTML = `<span class="tree-loading">Init error: ${escapeHtml(String(err))}</span>`;
    else document.getElementById("doc")?.insertAdjacentHTML("afterbegin", `<p class="empty-state">Workbench startup problem: ${escapeHtml(String(err))}</p>`);
  }

  const refreshBtn = document.getElementById("changesRefresh");
  if (refreshBtn) refreshBtn.addEventListener("click", async () => {
    _clearChanges();
    await refreshWorkbenchView();
    await checkVersion();
  });

  const dismissBtn = document.getElementById("changesDismiss");
  if (dismissBtn) dismissBtn.addEventListener("click", _clearChanges);

  document.getElementById("prPackageCancel")?.addEventListener("click", hidePrPackageDialog);
  document.getElementById("prPackageSubmit")?.addEventListener("click", submitPrPackage);
  document.getElementById("prPackageDoneClose")?.addEventListener("click", hidePrPackageDone);
  document.getElementById("prPackageOpenAsReview")?.addEventListener("click", openPrPackageAsReview);
  refreshPrPackageSummary();

  document.getElementById("docEditToggle")?.addEventListener("click", enterDocEdit);
  document.getElementById("docEditSave")?.addEventListener("click", saveDocEdit);
  document.getElementById("docEditCancel")?.addEventListener("click", () => exitDocEdit({ discard: true }));

  document.getElementById("docTocToggle")?.addEventListener("click", (e) => {
    const panel = document.getElementById("docToc");
    if (panel) panel.hidden = !panel.hidden;
    e.currentTarget.classList.toggle("is-active", panel && !panel.hidden);
  });
  document.getElementById("docTocClose")?.addEventListener("click", () => {
    const panel = document.getElementById("docToc");
    if (panel) panel.hidden = true;
    document.getElementById("docTocToggle")?.classList.remove("is-active");
  });

})();

// Make the doc-toolbar title clickable to return to home — but not when it
// currently holds a spec-header (icon + type + ID): that ID is the page's own
// identity, not a home button, so a click there must do nothing.
const docTitleEl = document.getElementById("docTitle");
if (docTitleEl) {
  docTitleEl.addEventListener("click", (event) => {
    // The spec-header's own type-badge link (data-workbench-file, see specHeaderFor() in
    // routes.js) needs real in-app navigation, not the title's default "click = go home"
    // behavior nor a full page reload from its plain href="?path=..." — bindWorkbenchFileLinks
    // only ever runs on #doc, never on #docTitle, so this link had a real href with nothing
    // wired to intercept it.
    const link = event.target.closest("[data-workbench-file]");
    if (link) { event.preventDefault(); loadFile(link.dataset.workbenchFile); return; }
    if (event.target.closest(".spec-header")) return;
    loadHome();
  });
}

window.addEventListener("popstate", async (event) => {
  const state = event.state;
  if (!state || !state.workbenchView) {
    currentPath = null;
    await loadHome({ historyMode: "none" });
    return;
  }
  currentPath = normalizeNavPath(state.path || "") || null;
  await reloadCurrentView({ historyMode: "none" });
});

document.querySelectorAll(".nav-shortcut").forEach((btn) => {
  btn.addEventListener("click", () => {
    const kind = (btn.dataset.navKind || "").toLowerCase();
    if (kind === "home") {
      loadHome();
      return;
    }
    if (kind === "file" && btn.dataset.path) {
      loadFile(btn.dataset.path);
    }
    if (kind === "types") {
      loadTypesView();
    }
    if (kind === "tags") {
      loadTagsView();
    }
    if (kind === "graph") {
      loadGraphView();
    }
    if (kind === "timeline") {
      loadTimelineView();
    }
    if (kind === "current") {
      loadCurrentChangesView();
    }
  });
});

// Sections marked data-menu-scope="<id>" (e.g. the Work tree's Current/
// Reviews/Releases/Git Issues shortcuts) only show while that menu is active
// — they're not real folders under every menu's tree, just a Work-specific
// entry point.
function applyMenuScopedVisibility() {
  document.querySelectorAll("[data-menu-scope]").forEach((el) => {
    el.hidden = el.dataset.menuScope !== activeMenu;
  });
}

applyMenuScopedVisibility();

document.querySelectorAll(".menu-option").forEach((btn) => {
  const menuId = btn.dataset.menuId || "";
  btn.classList.toggle("active", menuId === activeMenu);
  btn.setAttribute("aria-selected", menuId === activeMenu ? "true" : "false");
  btn.addEventListener("click", async () => {
    if (!menuId || menuId === activeMenu) return;
    activeMenu = menuId;
    try {
      localStorage.setItem(activeMenuStorageKey(), activeMenu);
    } catch (_) { /* ignore */ }
    document.querySelectorAll(".menu-option").forEach((item) => {
      const isActive = item.dataset.menuId === activeMenu;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    applyMenuScopedVisibility();
    // A right-panel tab that's scoped to the OTHER menu (e.g. Timeline,
    // Work-only) may currently be active — re-resolve so switching menus
    // never leaves an inaccessible tab showing as "active".
    const activeRightTab = document.querySelector("[data-right-tab].active");
    if (activeRightTab) setRightTab(activeRightTab.dataset.rightTab);
    await loadTree();
    await restoreMenuView(activeMenu, "replace");
  });
});

function filterManifestTable(input) {
  const table = input.closest('.manifest-table-view')?.querySelector('table');
  if (!table) return;
  const q = input.value.toLowerCase();
  table.querySelectorAll('tbody tr').forEach((row) => {
    row.style.display = row.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

function sortManifestTable(header) {
  const table = header.closest('table');
  const index = Array.from(header.parentElement.children).indexOf(header);
  const tbody = table.querySelector('tbody');
  const rows = Array.from(tbody.querySelectorAll('tr'));
  const asc = header.dataset.sortDirection !== 'asc';
  rows.sort((a, b) => {
    const av = a.children[index]?.textContent || '';
    const bv = b.children[index]?.textContent || '';
    return asc ? av.localeCompare(bv, undefined, { numeric: true }) : bv.localeCompare(av, undefined, { numeric: true });
  });
  table.querySelectorAll('th').forEach((th) => delete th.dataset.sortDirection);
  header.dataset.sortDirection = asc ? 'asc' : 'desc';
  rows.forEach((row) => tbody.appendChild(row));
}
