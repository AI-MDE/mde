// Shared modules (services/api-client.js, services/dom.js, services/router.js) — real ES
// modules loaded via dynamic import() since this file is a classic script (see those modules'
// own header comments for why). Assigned once, awaited at the very top of init() before
// anything that calls them runs; every extracted view module (entity-views.js, …) imports the
// same files directly instead of going through these script-scope bindings, so this indirection
// exists purely for app.js's own ~8000 lines of pre-existing call sites, not as the long-term pattern.
let getJson, putJson, postJson, patchJson, deleteJson, currentUserRequestHeaders, projectApiUrl, projectRawUrl, currentProjectRootParam, loadCurrentUser, saveCurrentUser;
let escapeHtml, el, _formatIsoDate;
// review.js's own reviewState object — components/tree-nav.js's updateTreeReviewIcons reads it
// through the getReviewState accessor in the shell below, since it has to run on every tree
// render, not just when a review action fires. Until review.js hands back its own (or when the
// review family is off), a state with no review open.
let reviewState = { activeReviewId: null, activeReview: null, detailOpen: false };
// Which plugin families are on (services/families.js): the loaders skip the modules of a family
// that is off, and every binding it would have handed back keeps its no-op default below.
let families = null;
// The view registry (services/view-registry.js): every view module registers its views in it, and
// this file opens addresses through it (openAddress). Seeded into both shells as `views`.
let views = null;
// The core's extension points and events (core/extensions/), the current page (core/CurrentPage.js)
// and the page's modes (core/PageMode.js): how components plug in and hear each other, without
// calling each other. Their chrome goes into the page's slots (core/ui/PageSlots.js).
let extensions = null;
let currentPage = null;
let pageMode = null;
// The open document (core/CurrentDocument.js): announces every change of it (DocumentChanged).
let currentDocument = null;
let WorkbenchEvent = null;
async function loadSharedModules() {
  const api = await import("./services/api-client.js");
  ({ getJson, putJson, postJson, patchJson, deleteJson, currentUserRequestHeaders, projectApiUrl, projectRawUrl, currentProjectRootParam, loadCurrentUser, saveCurrentUser } = api);
  const dom = await import("./services/dom.js");
  ({ escapeHtml, el, formatIsoDate: _formatIsoDate } = dom);
  router = await import("./services/router.js");
  const { ViewRegistry } = await import("./services/view-registry.js");
  views = ViewRegistry.createShared();
  const { ClientExtensions } = await import("./core/extensions/ClientExtensions.js");
  const { CurrentPage } = await import("./core/CurrentPage.js");
  const { PageMode } = await import("./core/PageMode.js");
  const { CurrentDocument } = await import("./core/CurrentDocument.js");
  const { Address } = await import("./services/address.js");
  ({ WorkbenchEvent } = await import("./core/extensions/WorkbenchEvent.js"));
  extensions = new ClientExtensions();
  currentPage = new CurrentPage(extensions.events, () => normalizeNavPath(router.getCurrentPath() || ""));
  pageMode = new PageMode(extensions.events);
  currentDocument = new CurrentDocument(extensions.events);
  // Every navigation (router.setCurrentPath) is a page asked for. When what is asked for is not a
  // document (Home, or an address a view is registered for), the main panel shows no document;
  // a document is announced by the document view once it is on the screen.
  window.addEventListener("workbench:navigate", (event) => {
    const path = event.detail?.path || "";
    extensions.events.emit(WorkbenchEvent.DocumentSelected, { path });
    const address = path ? Address.parse(path) : null;
    if (!path || (address && views.find(address))) currentDocument.clear();
  });
  const { ClientFamilies } = await import("./services/families.js");
  families = await ClientFamilies.load();
  families.applyToBody();
  // The navigation controls and views Settings hides (services/nav-preferences.js), before the first page.
  const { NavPreferences } = await import("./services/nav-preferences.js");
  await NavPreferences.load();
}

// Component/view contracts (which module loads, what it needs from this app shell, what it hands
// back): the shell's own (core) modules in services/shell-modules.js, the plugin modules in
// services/plugins.js. Each phase loads the core first, then the plugins, so a plugin can rely on
// every core binding and the core needs no plugin (families.json; work/workbench enhancements.md,
// section 3.1.2). loadComponentModules()/loadViewModules() build the one `shell` object each
// contract reads from (this file's own callback functions — loadHome, syncBrowserHistory, …,
// plain function declarations so they're hoisted/available regardless of call order) and write
// the returned bindings back onto this file's own script-scope `let`s.
//
// Only what a module handed back is written back (handedBack): a family that is off hands back
// nothing, so each of its bindings keeps its no-op default (the `name = name` defaults below). The
// shell's own seeded values are never written back: a lazy wrapper such as
// (...a) => hideAppHost(...a), copied into hideAppHost itself, would call itself forever.
function seededValues(shell) { return new Set(Object.values(shell)); }
function handedBack(shell, seeded) {
  return Object.fromEntries(Object.entries(shell).filter(([, value]) => !seeded.has(value)));
}

async function loadComponentModules() {
  const { ShellModules } = await import("./services/shell-modules.js");
  const { loadComponentPlugins } = await import("./services/plugins.js");
  // Lazy wrappers for bindings a view plugin supplies later (see plugins.js's header comment).
  const shell = {
    extensions, currentPage, pageMode, currentDocument,
    views, setRightTab, initRightTabs, setIndexStatus, projectStorageScope,
    getActiveMenu: () => activeMenu, getChangedFiles: () => _changedFiles, showChanges: _showChanges,
    getReviewState: () => reviewState,
    loadFile: (...a) => loadFile(...a), loadPrototype: (...a) => loadPrototype(...a),
    bindWorkbenchFileLinks: (...a) => bindWorkbenchFileLinks(...a), normalizeNavPath: (p) => normalizeNavPath(p),
    showReviewCreateForm: (...a) => showReviewCreateForm(...a),
  };
  const seeded = seededValues(shell);
  await ShellModules.loadComponents(shell);
  await loadComponentPlugins(shell, families);
  ({ setAssistContext = setAssistContext, initAiAssist = initAiAssist, initCurrentUser = initCurrentUser, setSystemTabRecord = setSystemTabRecord, loadSystemInfo = loadSystemInfo, initThemeToggle = initThemeToggle, applySessionTheme = applySessionTheme,
     initNavToggle = initNavToggle, initPanelControls = initPanelControls, bindKnownObjectLinks = bindKnownObjectLinks, renderMermaid = renderMermaid, loadObject = loadObject,
     impactStatusForPath = impactStatusForPath, impactDetailForPath = impactDetailForPath, impactChangeSummary = impactChangeSummary, impactStatusLabel = impactStatusLabel, renderImpactDiffPreview = renderImpactDiffPreview,
     loadTree = loadTree, applyNavSelection = applyNavSelection, suppressNextReveal = suppressNextReveal, updateTreeReviewIcons = updateTreeReviewIcons, normalizeNavPath = normalizeNavPath, firstFilePathFromTree = firstFilePathFromTree,
     getTreeScrollContainer = getTreeScrollContainer, saveTreeViewport = saveTreeViewport, getCurrentTree = getCurrentTree, getCurrentDefaultFile = getCurrentDefaultFile, loadFileDetails = loadFileDetails,
     vcsApiUrl = vcsApiUrl, refreshPrPackageSummary = refreshPrPackageSummary, showPrPackageDialog = showPrPackageDialog, initPrPackage = initPrPackage, initSearch = initSearch, applyUiModes = applyUiModes } = handedBack(shell, seeded));
}

async function loadViewModules() {
  const { ShellModules } = await import("./services/shell-modules.js");
  const { loadViewPlugins } = await import("./services/plugins.js");
  const shell = {
    views, setAssistContext, setSystemTabRecord, loadFileDetails, applyNavSelection, syncBrowserHistory, loadHome,
    normalizeNavPath, updateTreeReviewIcons, bindKnownObjectLinks, renderMermaid, impactDetailForPath, renderImpactDiffPreview,
    showPrPackageDialog, vcsApiUrl, setRightTab,
    projectApiUrl: (p) => projectApiUrl(p),
    getReviewState: () => reviewState, loadPageReviewIntoForm: (...a) => loadPageReviewIntoForm(...a),
    extensions, currentPage, pageMode, currentDocument,
    // Lazy wrappers for bindings a later view plugin supplies (see plugins.js's header comment).
    hideAppHost: (...a) => hideAppHost(...a),
    openReview: (...a) => openReview(...a), showReviewCreateForm: (...a) => showReviewCreateForm(...a),
  };
  const seeded = seededValues(shell);
  await ShellModules.loadViews(shell);
  // A location from the Live views the Workbench no longer has (entity data now opens in its own
  // window; use cases are tried in the application's pages), remembered from an earlier session:
  // Home.
  for (const scheme of ["entity-data", "use-case-run"]) {
    views.register({ id: `retired-${scheme}`, scheme, open: () => loadHome() });
  }
  await loadViewPlugins(shell, families);
  ({
    loadFile = loadFile, setDocTabState = setDocTabState, clearTracePanel = clearTracePanel, renderBreadcrumb = renderBreadcrumb, bindWorkbenchFileLinks = bindWorkbenchFileLinks, initDocToolbar = initDocToolbar,
    hideAppHost = hideAppHost, loadPrototype = loadPrototype,
    fetchReviewList = fetchReviewList, renderReviewPickerHeader = renderReviewPickerHeader, initReviewPickerHeader = initReviewPickerHeader, showActiveReview = showActiveReview, hideActiveReview = hideActiveReview, loadPageReviewIntoForm = loadPageReviewIntoForm,
    updatePageReviewNav = updatePageReviewNav, savePageReview = savePageReview, openReview = openReview, deleteReview = deleteReview, editReview = editReview, setReviewLifecycleStatus = setReviewLifecycleStatus, showReviewCreateForm = showReviewCreateForm,
    initReviewWidgets = initReviewWidgets, restoreActiveReviewFromStorage = restoreActiveReviewFromStorage, applyReviewLink = applyReviewLink, reviewState = reviewState,
    initWorkTreeFolders = initWorkTreeFolders, toggleWorkTreeFolder = toggleWorkTreeFolder,
  } = handedBack(shell, seeded));
}

let router;
const _changedFiles = new Set();
// Plan-impact badges — extracted to components/plan-impact.js. Bound once in init() (see
// loadComponentModules()); _showChanges below and doc-viewer.js's loadFile read them.
let impactStatusForPath = () => "";
let impactDetailForPath = () => null;
let impactChangeSummary = () => "";
let impactStatusLabel = () => "";
let renderImpactDiffPreview = () => null;
const ACTIVE_MENU_KEY = "mde-workbench:active-menu";
// Theme toggle — extracted to components/theme.js. Dynamically imported and bound once in
// init() (see loadComponentModules()).
let initThemeToggle = () => {};
let applySessionTheme = () => {};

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
// Left-panel tree — extracted to components/tree-nav.js. Bound once in init() (see
// loadComponentModules()).
let loadTree = async () => {};
let applyNavSelection = () => {};
let suppressNextReveal = () => {};
let updateTreeReviewIcons = () => {};
let normalizeNavPath = (p) => p;
let firstFilePathFromTree = () => "";
let getTreeScrollContainer = () => null;
let saveTreeViewport = () => {};
let getCurrentTree = () => [];
let getCurrentDefaultFile = () => "";
let activeMenu = (() => {
  try {
    return localStorage.getItem(activeMenuStorageKey()) || document.querySelector(".menu-option.active")?.dataset.menuId || "knowledge";
  } catch (_) {
    return document.querySelector(".menu-option.active")?.dataset.menuId || "knowledge";
  }
})();

// The badge at the bottom left: the tools' version (checkVersion), and the project index's state.
// Two numbers arrive here: the tools' version and the index's build counter (the tree, the live
// reload). Only the tools' version is shown as "v…"; the index build is in the tooltip. Before,
// whichever came last won, so after a restart the badge read "v1".
let toolsVersion = null;
let indexBuild = null;
function setIndexStatus({ version = null, indexing = false, error = false, tools = null } = {}) {
  const el = document.getElementById("indexStatus");
  if (!el) return;
  if (tools !== null && tools !== undefined) toolsVersion = tools;
  else if (version !== null && version !== undefined) indexBuild = version;
  const text = el.querySelector(".index-status-text");
  el.classList.toggle("indexing", !!indexing);
  el.classList.toggle("error", !!error);
  if (text) {
    if (error) text.textContent = "index error";
    else if (indexing) text.textContent = toolsVersion ? `v${toolsVersion} · indexing` : "indexing";
    else if (toolsVersion) text.textContent = `v${toolsVersion}`;
    else if (indexBuild !== null) text.textContent = `index ${indexBuild}`;
  }
  el.title = `MDE tools ${toolsVersion ? `v${toolsVersion}` : "(version not known yet)"} · project index ${error ? "error" : indexing ? "rebuilding" : indexBuild !== null ? `build ${indexBuild}` : "not built yet"}`;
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
    const folder = document.body.dataset.projectRoot;
    if (folder) url.searchParams.set("folder", folder.replace(/\\/g, "/"));
    const normalized = normalizeNavPath(path);
    if (normalized) url.searchParams.set("path", normalized);
    else url.searchParams.delete("path");
    return `${url.pathname}${url.search}${url.hash}`;
  } catch (_) {
    return window.location.href;
  }
}

function syncBrowserHistory(path = router.getCurrentPath(), mode = "push") {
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

function projectStorageScope() {
  const root = document.body ? (document.body.dataset.projectRoot || "") : "";
  return root || window.location.pathname || "default";
}

function activeMenuStorageKey() {
  return `${ACTIVE_MENU_KEY}:${projectStorageScope()}`;
}

async function restoreOrReloadCurrentView(historyMode = "replace", { reloadDashboard = true } = {}) {
  const normalized = normalizeNavPath(router.getCurrentPath());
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
    // do with what's actually on screen right now. Retrying the SAME page router.getCurrentPath() already
    // points at is the correct recovery — this runs on every SSE rebuild tick, so a real,
    // still-broken page fails visibly and repeatedly instead of silently teleporting the user
    // back to an unrelated stale page each time.
    console.warn("[workbench] restoreOrReloadCurrentView: reload failed, staying on", normalized, err);
  }
}

// The files changed since the current view was last refreshed (the SSE "changed" messages), and whether a change came
// with no paths (the OS dropped them, or a refresh not caused by files): the view then decides as for any change.
const _refreshPaths = new Set();
let _unknownChange = true;
async function refreshWorkbenchView({ reloadDashboard = true } = {}) {
  if (uiRefreshPromise) {
    uiRefreshQueued = true;
    return uiRefreshPromise;
  }
  uiRefreshPromise = (async () => {
    try {
      await loadTree();
      // the files changed since the last refresh: a view redraws only when it may (unsaved work) and wants to
      const paths = _unknownChange ? null : [..._refreshPaths];
      _refreshPaths.clear(); _unknownChange = false;
      if (router.canReloadCurrentView(paths)) await restoreOrReloadCurrentView("replace", { reloadDashboard });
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
    return `<li class="${cls}"><a href="#" class="changes-path" data-path="${escapeHtml(p)}" title="Open ${escapeHtml(p)}">${escapeHtml(p)}</a>${badge}${change}</li>`;
  }).join("");
  section.hidden = false;
}

function _clearChanges() {
  _changedFiles.clear();
  const section = document.getElementById("changes-section");
  if (section) section.hidden = true;
}

// One refresh at a time. A rebuild that arrives while a refresh is running doesn't start a second
// one alongside it; it asks for exactly one more refresh when the current one ends, however many
// rebuilds arrived meanwhile. (Overlapping refreshes, each reloading the tree and the open view,
// were what froze the page while many files changed.)
let _refreshRunning = false, _refreshAgain = false;
// One refresh at a time: while it runs, new changes only set a flag (_refreshAgain), and nothing
// else checks the page (window.mdeRefreshing: the annotations observer waits for it to return).
// When it returns and changes came in, one more refresh follows, once the browser is idle, so
// clicks that waited are handled first, even while an agent keeps writing files.
const whenIdle = () => new Promise((resolve) => (window.requestIdleCallback ? requestIdleCallback(() => resolve(), { timeout: 5000 }) : setTimeout(resolve, 0)));
async function refreshAfterRebuild() {
  if (_refreshRunning) { _refreshAgain = true; return; }
  _refreshRunning = true;
  try {
    let first = true;
    do {
      if (!first) await whenIdle();
      first = false;
      _refreshAgain = false;
      const onDashboard = !normalizeNavPath(router.getCurrentPath());
      const reloadDashboard = onDashboard && _dashboardReloadPending;
      _dashboardReloadPending = false;
      window.mdeRefreshing = true;
      try { await refreshWorkbenchView({ reloadDashboard }); }
      finally { window.mdeRefreshing = false; }
      extensions.events.emit(WorkbenchEvent.RefreshSettled, {}); // the one check the refresh held back (annotations redraw)
    } while (_refreshAgain);
  } finally {
    _refreshRunning = false;
  }
}

function connectSSE() {
  const es = new EventSource(projectApiUrl("/api/events"));
  es.onmessage = async (e) => {
    let d;
    try { d = JSON.parse(e.data); }
    catch (err) { console.error("[workbench] SSE: bad json", e.data, err); return; }
    if (d.type === "changed") {
      setIndexStatus({ indexing: true });
      // One message carries every path changed in a burst (LiveReloadService batches them).
      const paths = (Array.isArray(d.paths) ? d.paths : [d.path]).map((p) => String(p || "")).filter(Boolean);
      if (!paths.length) _unknownChange = true;
      for (const p of paths) _refreshPaths.add(p);
      for (const p of paths) {
        // Re-adding an existing Set entry doesn't move it — delete first so a
        // file changed again is bumped back to "most recent" instead of
        // staying pinned at its original position.
        _changedFiles.delete(p);
        _changedFiles.add(p);
      }
      _showChanges();
      extensions.events.emit(WorkbenchEvent.FilesChanged, { paths });
      refreshPrPackageSummary();
      // The dashboard reflects plan state, which only changes when a plan's
      // status.md is (re)written — so only a status.md change warrants a
      // dashboard reload. Other file saves (specs, source, docs) rebuild the
      // index but must NOT reload the dashboard on every keystroke-save.
      if (paths.some((p) => /(^|\/)plans\/[^/]+\/status\.md$/.test(p))) {
        _dashboardReloadPending = true;
      }
    } else if (d.type === "rebuilt") {
      setIndexStatus({ version: d.version, indexing: false });
      if (d.initial && !workbenchInitialized) {
        return;
      }
      // Reload the dashboard only when a status.md changed since the last
      // rebuild AND the dashboard is the current view. Every other rebuild
      // keeps the dashboard DOM stable (reloadDashboard:false) — no flashing
      // "Loading dashboard" on ordinary saves.
      await refreshAfterRebuild();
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

// currentProjectRootParam/projectApiUrl/projectRawUrl: now provided by services/api-client.js.

// el(): now provided by services/dom.js.

// Switching menus opens the menu's first file (or Home for Knowledge).
async function restoreMenuView(menuId, historyMode = "replace") {
  const firstPath = menuId === "knowledge" ? "" : firstFilePathFromTree(getCurrentTree());
  if (firstPath) {
    await loadFile(firstPath, { historyMode });
  } else {
    await loadHome({ historyMode });
  }
}

// Document panel (loadFile, breadcrumb, markdown editor, TOC, in-doc links) — extracted to
// views/doc-viewer.js; Details tab — extracted to components/file-details.js. Bound once in
// init() (see loadComponentModules()/loadViewModules()).
let loadFile = async () => {};
let setDocTabState = () => {};
let clearTracePanel = () => {};
let renderBreadcrumb = () => {};
let bindWorkbenchFileLinks = () => {};
let initDocToolbar = () => {};
let loadFileDetails = () => {};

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
  const target = (activeMenu === "knowledge" && getCurrentDefaultFile()) || firstFilePathFromTree(getCurrentTree());
  if (target) {
    suppressNextReveal(); // opened by itself, not by the user: its folders stay as they are
    await loadFile(target, { historyMode });
    return;
  }
  router.setCurrentPath(null);
  syncBrowserHistory("", historyMode);
  document.getElementById("docTitle").textContent = activeMenu === "mde-docs" ? "Docs" : "Walkthrough";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  document.getElementById("doc").innerHTML = `<p class="empty-state">No pages are available in this menu.</p>`;
  applyNavSelection();
}

// Live app view — extracted to views/app-host.js; prototype launcher — extracted to
// views/prototype-view.js. Bound once in init() (see loadViewModules()).
let hideAppHost = () => {};
let loadPrototype = async () => {};

// Types/Tags/Graph (views/concepts-view.js) and Roles/Notes (views/roles-notes-view.js) register
// in the view registry (`views`) and are opened through it; this file does not name them.

// Current, Releases and Timeline (review), the annotations list (annotations), the App view and
// prototypes (running application), and a work item's detail register in the view registry from
// their families (services/plugins.js); this file opens them only through openAddress.

// Work-tree sidebar (Reviews/Releases/Git Issues) — moved to views/work-tree.js.
let initWorkTreeFolders = () => {};
let toggleWorkTreeFolder = async () => {};

// Known-object links + Mermaid rendering — extracted to components/object-links-mermaid.js.
// Dynamically imported and bound once in init() (see loadComponentModules()).
let bindKnownObjectLinks = () => {};
let renderMermaid = () => {};
let loadObject = async () => {};

// Header search — extracted to components/search.js; initSearch() wires it from init().
let initSearch = () => {};

// escapeHtml(): now provided by services/dom.js.

async function checkVersion() {
  const data = await getJson("/api/version");
  if (data && data.version !== undefined) {
    setIndexStatus({ tools: data.version, indexing: false });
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

async function reloadCurrentView(options = {}) {
  await openAddress(router.getCurrentPath(), { historyMode: options.historyMode || "replace" });
}

// Opens a location (services/address.js): Home when there is none, else the view registered for its
// address (services/view-registry.js: the file view for any address no other view is registered
// for). Used for a reload, the browser's back and forward, and the left panel's shortcuts.
async function openAddress(location, options = {}) {
  const { historyMode } = options;
  const normalized = normalizeNavPath(location);
  if (!normalized) {
    await loadHome({ historyMode: historyMode || "push" });
    return;
  }
  if (await views.open(location, { historyMode })) return;
  await loadFile(location, { historyMode });
}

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
    loadFileDetails(normalizeNavPath(router.getCurrentPath() || ""));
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
let applyReviewLink = async () => null;
// AI Assist panel + current-user popover — extracted to components/ai-assist.js. Bound once
// in init() (see loadComponentModules()); setAssistContext is re-exposed here since app.js's
// own loadFile() (and every extracted view module) calls it directly, same reverse-binding
// shape as router.js's bindRouter but for a function this file needs handed back to it.
let setAssistContext = () => {};
let initAiAssist = () => {};
let initCurrentUser = () => {};

// "Create Pull Request Package" dialogs — extracted to components/pr-package.js. Bound once in
// init() (see loadComponentModules()).
let vcsApiUrl = (suffix = "") => suffix;
let refreshPrPackageSummary = async () => {};
let showPrPackageDialog = async () => {};
let initPrPackage = () => {};

// UI modes (<body> data-* flags) — extracted to components/ui-modes.js. Bound once in init().
let applyUiModes = async () => {};

(async function init() {
  try {
    await loadSharedModules();
    await loadComponentModules();
    initSearch();
    await loadViewModules();
    // The components' chrome into the page's slots, and their stylesheets: before anything looks
    // for their elements (doc tabs, their own startup).
    const { PageSlots } = await import("./core/ui/PageSlots.js");
    new PageSlots(document, extensions).mount();
    // Customize mode: the tools arranged on the page (the footer's ✎ Customize, Settings → Tools).
    const { CustomizeMode } = await import("./components/customize-mode.js");
    CustomizeMode.shared = new CustomizeMode({ document, pageMode });
    CustomizeMode.shared.init();
    await applyUiModes();
    initThemeToggle();
    initNavToggle();
    initCurrentUser();
    initAiAssist();
    // The popped-out AI Assist window (?assist=window) shows only the panel: no tree, views, or live reload.
    if (new URLSearchParams(location.search).get("assist") === "window") return;
    initPanelControls();
    // Document tabs follow every navigation from here on, so the first page is a tab too.
    const { initDocTabs } = await import("./components/doc-tabs.js");
    initDocTabs({
      openPath: async (path) => { router.setCurrentPath(path || null); await reloadCurrentView({ historyMode: "push" }); },
      normalizeNavPath, projectStorageScope, events: extensions.events,
    });
    // Page links in the document: a preview card on hover, and (when turned on) stacked pages.
    const { PageRenderer } = await import("./components/page-render.js");
    const pageRenderer = new PageRenderer({ bindKnownObjectLinks, renderMermaid });
    const { initLinkPreview } = await import("./components/link-preview.js");
    initLinkPreview(pageRenderer);
    const { initPageStack } = await import("./components/page-stack.js");
    initPageStack({ renderer: pageRenderer, loadFile: (...a) => loadFile(...a), normalizeNavPath, pageMode });
    initWorkTreeFolders();
    initReviewPickerHeader();
    initReviewWidgets();
    const initialView = router.setCurrentPath(null);
    // Each component's startup (annotations, so far), in the order they registered.
    await extensions.runStartup();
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
    // A review link (?review=<id>) opens that review, its filters and theme; with no page named,
    // it opens the review's first page instead of the landing page.
    const reviewFirstPage = await applyReviewLink({ applySessionTheme });
    if (!initialView.isCurrent()) {
      // A user already navigated while startup requests were pending.
    } else if (reviewFirstPage && !urlPath) {
      await loadFile(reviewFirstPage);
    } else if (urlPath) {
      // A URL view path can point at a file that no longer exists (stale bookmark, a
      // different project, a fresh init) — loading it 404s. Do NOT let that fatally blank
      // the workbench ("Init error: Not Found"); fall back to the dashboard instead. This is
      // the ONLY place a stale URL/stored path is trusted at all — restoreOrReloadCurrentView's
      // own failure path (used on every later SSE rebuild) deliberately does NOT re-consult the
      // URL or sessionStorage on a transient reload failure, since by then they can be stale
      // and unrelated to whatever page is actually on screen (see its own comment).
      router.setCurrentPath(urlPath);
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
    _unknownChange = true;   // asked for: every view redraws, whatever changed
    await refreshWorkbenchView();
    await checkVersion();
  });

  const dismissBtn = document.getElementById("changesDismiss");
  if (dismissBtn) dismissBtn.addEventListener("click", _clearChanges);

  // A changed file opens when clicked: the list is the files changed while you watch, newest first.
  document.getElementById("changesList")?.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a.changes-path[data-path]") : null;
    if (!link) return;
    event.preventDefault();
    loadFile(link.dataset.path);
  });

  initPrPackage();

  initDocToolbar();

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
    // No Workbench state: the browser fires this when only the #fragment changed too (an in-page
    // anchor, a table-of-contents link, an href="#" a handler didn't stop). That is not leaving
    // the page: the address still names it, so stay. Going Home here sent the user to the tree's
    // first file whenever such a link was followed. A different page in the address opens that
    // page; only an address with no page goes Home.
    const urlPath = currentUrlViewPath();
    if (urlPath && urlPath === normalizeNavPath(router.getCurrentPath() || "")) return;
    if (urlPath) {
      router.setCurrentPath(urlPath);
      await reloadCurrentView({ historyMode: "none" });
      return;
    }
    if (router.getCurrentPath() && location.hash) return; // only a fragment was added to a page's address
    router.setCurrentPath(null);
    await loadHome({ historyMode: "none" });
    return;
  }
  router.setCurrentPath(normalizeNavPath(state.path || "") || null);
  await reloadCurrentView({ historyMode: "none" });
});

// A left-panel shortcut opens its address (data-address, or a file's data-path); "home" opens Home.
document.querySelectorAll(".nav-shortcut").forEach((btn) => {
  btn.addEventListener("click", () => {
    if ((btn.dataset.navKind || "").toLowerCase() === "home") {
      loadHome();
      return;
    }
    const location = btn.dataset.address || btn.dataset.path;
    if (location) openAddress(location, { historyMode: "push" });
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
