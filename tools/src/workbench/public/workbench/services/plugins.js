// Plugin contracts: a single, central place declaring which optional feature modules app.js
// loads, what each one needs from the app shell (its own callback functions — hideAppHost,
// setAssistContext, …), and what it hands back — the client-side counterpart to
// server/plugins.ts's per-group Ctx contracts. Before this file, that same information (module
// path, deps object, which returned functions get bound back onto app.js's own script-scope
// bindings) lived inline, spread across app.js's loadComponentModules()/loadViewModules(), with
// each module's true dependency shape only visible by reading the deps object literal at its own
// call site. Centralizing it here doesn't change what loads, when, or with what deps — every
// contract's `deps(shell)`/`apply(mod, shell)` below is a direct extraction of what app.js's own
// loader functions did inline, verbatim, so behavior is unchanged.
//
// Order matters and is preserved exactly (see each contract's own comment for why): ai-assist
// before the view modules (setAssistContext must be real before it's captured into their deps),
// annotations before review (reviewState/annotationPagePath capture-by-reference), review before
// work-tree (work-tree.js statically imports review.js's own exports directly).
//
// A deps(shell) read captures whatever the shell holds at that moment. For a binding supplied by
// a plugin later in load order (e.g. loadFile, from doc-viewer, needed by component plugins that
// load first), app.js seeds the shell with a lazy wrapper — (...a) => loadFile(...a) over its own
// script-scope `let` — which that later plugin's apply() then replaces with the real function.
//
// `shell` is the one object app.js builds from its own local functions/state accessors and passes
// through loadComponentPlugins()/loadViewPlugins() — each contract's `deps(shell)` reads exactly
// the callbacks it needs from it (nothing else), and `apply(mod, shell)` writes this module's
// returned bindings back onto `shell` under the same names app.js's own `let`s already expect, so
// app.js can keep its existing ~8000 lines of call sites unchanged.

export const COMPONENT_PLUGINS = [
  {
    name: "ai-assist",
    path: "../components/ai-assist.js",
    deps: () => undefined, // ai-assist.js's own init functions take no deps object
    apply(mod, shell) {
      shell.setAssistContext = mod.setAssistContext;
      shell.initAiAssist = mod.initAiAssist;
      shell.initCurrentUser = mod.initCurrentUser;
    },
  },
  {
    name: "system-tab",
    path: "../components/system-tab.js",
    deps: (shell) => ({ setRightTab: shell.setRightTab }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.setSystemTabRecord = mod.setSystemTabRecord;
      shell.loadSystemInfo = mod.loadSystemInfo;
    },
  },
  {
    name: "theme",
    path: "../components/theme.js",
    deps: () => undefined,
    apply(mod, shell) {
      shell.initThemeToggle = mod.initThemeToggle;
    },
  },
  {
    name: "layout-controls",
    path: "../components/layout-controls.js",
    deps: (shell) => ({ initRightTabs: shell.initRightTabs }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.initNavToggle = mod.initNavToggle;
      shell.initPanelControls = mod.initPanelControls;
    },
  },
  {
    name: "object-links-mermaid",
    path: "../components/object-links-mermaid.js",
    deps: (shell) => ({ loadFile: shell.loadFile }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.bindKnownObjectLinks = mod.bindKnownObjectLinks;
      shell.renderMermaid = mod.renderMermaid;
      shell.loadObject = mod.loadObject;
    },
  },
  {
    name: "plan-impact",
    path: "../components/plan-impact.js",
    deps: (shell) => ({ normalizeNavPath: shell.normalizeNavPath }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.setPlanImpacts = mod.setPlanImpacts;
      shell.impactStatusForPath = mod.impactStatusForPath;
      shell.impactDetailForPath = mod.impactDetailForPath;
      shell.impactChangeSummary = mod.impactChangeSummary;
      shell.impactStatusLabel = mod.impactStatusLabel;
      shell.renderImpactDiffPreview = mod.renderImpactDiffPreview;
    },
  },
  // After plan-impact: reads its setPlanImpacts/impact* bindings off the shell.
  {
    name: "tree-nav",
    path: "../components/tree-nav.js",
    deps: (shell) => ({
      getActiveMenu: shell.getActiveMenu, projectStorageScope: shell.projectStorageScope, setIndexStatus: shell.setIndexStatus,
      getChangedFiles: shell.getChangedFiles, showChanges: shell.showChanges, setPlanImpacts: shell.setPlanImpacts,
      impactStatusForPath: shell.impactStatusForPath, impactDetailForPath: shell.impactDetailForPath,
      impactStatusLabel: shell.impactStatusLabel, impactChangeSummary: shell.impactChangeSummary,
      loadFile: shell.loadFile, loadPrototype: shell.loadPrototype, getReviewState: shell.getReviewState,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadTree = mod.loadTree;
      shell.applyNavSelection = mod.applyNavSelection;
      shell.updateTreeReviewIcons = mod.updateTreeReviewIcons;
      shell.normalizeNavPath = mod.normalizeNavPath;
      shell.firstFilePathFromTree = mod.firstFilePathFromTree;
      shell.getTreeScrollContainer = mod.getTreeScrollContainer;
      shell.saveTreeViewport = mod.saveTreeViewport;
      shell.getCurrentTree = mod.getCurrentTree;
      shell.getCurrentDefaultFile = mod.getCurrentDefaultFile;
      shell.expandAll = mod.expandAll;
      shell.collapseAll = mod.collapseAll;
    },
  },
  {
    name: "file-details",
    path: "../components/file-details.js",
    deps: (shell) => ({
      bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks,
      // Lazy: the annotations view plugin loads after this component, so shell.renderAnnotationsForPage is set later.
      renderAnnotationsForPage: () => shell.renderAnnotationsForPage?.(),
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadFileDetails = mod.loadFileDetails;
    },
  },
  {
    name: "pr-package",
    path: "../components/pr-package.js",
    deps: (shell) => ({ showReviewCreateForm: shell.showReviewCreateForm }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.vcsApiUrl = mod.vcsApiUrl;
      shell.refreshPrPackageSummary = mod.refreshPrPackageSummary;
      shell.showPrPackageDialog = mod.showPrPackageDialog;
      shell.initPrPackage = mod.initPrPackage;
    },
  },
  // After object-links-mermaid: reads its loadObject binding off the shell.
  {
    name: "search",
    path: "../components/search.js",
    deps: (shell) => ({ loadFile: shell.loadFile, loadObject: shell.loadObject }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.initSearch = mod.initSearch;
    },
  },
  {
    name: "ui-modes",
    path: "../components/ui-modes.js",
    deps: () => undefined,
    apply(mod, shell) {
      shell.applyUiModes = mod.applyUiModes;
      shell.filterManifestTable = mod.filterManifestTable;
      shell.sortManifestTable = mod.sortManifestTable;
    },
  },
];

export const VIEW_PLUGINS = [
  {
    name: "page-spec-view",
    path: "../views/page-spec-view.js",
    deps: () => undefined,
    apply(mod, shell) {
      shell.renderPanelInventory = mod.renderPanelInventory;
    },
  },
  {
    name: "doc-viewer",
    path: "../views/doc-viewer.js",
    deps: (shell) => ({
      loadRolesView: shell.loadRolesView, loadNotesView: shell.loadNotesView, closeGuidePanel: shell.closeGuidePanel,
      setSystemTabRecord: shell.setSystemTabRecord, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory,
      hideAppHost: shell.hideAppHost, setAssistContext: shell.setAssistContext, bindKnownObjectLinks: shell.bindKnownObjectLinks,
      renderMermaid: shell.renderMermaid, renderPanelInventory: shell.renderPanelInventory, impactDetailForPath: shell.impactDetailForPath,
      renderImpactDiffPreview: shell.renderImpactDiffPreview, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection,
      normalizeNavPath: shell.normalizeNavPath, loadEntityDataView: shell.loadEntityDataView, loadUseCaseRunView: shell.loadUseCaseRunView,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadFile = mod.loadFile;
      shell.setDocTabState = mod.setDocTabState;
      shell.clearTracePanel = mod.clearTracePanel;
      shell.renderBreadcrumb = mod.renderBreadcrumb;
      shell.exitDocEdit = mod.exitDocEdit;
      shell.bindWorkbenchFileLinks = mod.bindWorkbenchFileLinks;
      shell.initDocToolbar = mod.initDocToolbar;
      shell.loadRuleCategory = mod.loadRuleCategory;
    },
  },
  {
    name: "app-host",
    path: "../views/app-host.js",
    deps: (shell) => ({
      exitDocEdit: shell.exitDocEdit, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      applyNavSelection: shell.applyNavSelection, getAnnotationState: shell.getAnnotationState,
      scheduleAnnotationsRender: shell.scheduleAnnotationsRender, handleAppPositions: shell.handleAppPositions,
      getAnnotationApi: shell.getAnnotationApi, openAnnotationEditor: shell.openAnnotationEditor,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.hideAppHost = mod.hideAppHost;
      shell.loadApp = mod.loadApp;
      shell.getAppFrameContext = mod.getAppFrameContext;
    },
  },
  {
    name: "prototype-view",
    path: "../views/prototype-view.js",
    deps: (shell) => ({
      exitDocEdit: shell.exitDocEdit, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      applyNavSelection: shell.applyNavSelection,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadPrototype = mod.loadPrototype;
    },
  },
  {
    name: "timeline-view",
    path: "../views/timeline-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      setDocTabState: shell.setDocTabState, applyNavSelection: shell.applyNavSelection, bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks,
      openReview: shell.openReview, setRightTab: shell.setRightTab, showPrPackageDialog: shell.showPrPackageDialog,
      showReviewCreateForm: shell.showReviewCreateForm,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadTimelineView = mod.loadTimelineView;
    },
  },
  {
    name: "current-releases-view",
    path: "../views/current-releases-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      setDocTabState: shell.setDocTabState, applyNavSelection: shell.applyNavSelection, bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks,
      vcsApiUrl: shell.vcsApiUrl,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadCurrentChangesView = mod.loadCurrentChangesView;
      shell.loadReleasesView = mod.loadReleasesView;
    },
  },
  {
    name: "product-dashboard",
    path: "../views/product-dashboard.js",
    deps: (shell) => ({ loadFile: shell.loadFile }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.renderProductDashboardHtml = mod.renderProductDashboardHtml;
      shell.bindProductDashboard = mod.bindProductDashboard;
      shell.renderProductDetailInPanel = mod.renderProductDetailInPanel;
    },
  },
  {
    name: "entity-data-view",
    path: "../views/entity-data-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, setAssistContext: shell.setAssistContext, setSystemTabRecord: shell.setSystemTabRecord,
      clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection, renderBreadcrumb: shell.renderBreadcrumb,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadEntityDataView = mod.loadEntityDataView;
    },
  },
  {
    name: "use-case-run-view",
    path: "../views/use-case-run-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, setAssistContext: shell.setAssistContext,
      clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection, renderBreadcrumb: shell.renderBreadcrumb,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadUseCaseRunView = mod.loadUseCaseRunView;
    },
  },
  {
    name: "roles-notes-view",
    path: "../views/roles-notes-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory, renderBreadcrumb: shell.renderBreadcrumb,
      clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection, setDocTabState: shell.setDocTabState, loadFile: shell.loadFile,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadRolesView = mod.loadRolesView;
      shell.loadNotesView = mod.loadNotesView;
    },
  },
  {
    name: "concepts-view",
    path: "../views/concepts-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory, renderBreadcrumb: shell.renderBreadcrumb,
      clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection, setDocTabState: shell.setDocTabState,
      bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks, loadFile: shell.loadFile,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadTypesView = mod.loadTypesView;
      shell.loadTagsView = mod.loadTagsView;
      shell.loadGraphView = mod.loadGraphView;
    },
  },
  // annotations before work-tree/review below: review.js's init(deps) captures
  // annotationPagePath BY VALUE, and work-tree.js's onReviewsChanged (passed into review.js)
  // depends on review.js already being initialized — so the real load order is
  // annotations -> review -> work-tree, even though work-tree is declared as its own contract
  // for symmetry with every other view. loadViewPlugins() (app.js) is responsible for calling
  // these three in THIS list's order; see this file's own header comment.
  {
    name: "annotations",
    path: "../views/annotations.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory, renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel,
      loadFileDetails: shell.loadFileDetails, setDocTabState: shell.setDocTabState, applyNavSelection: shell.applyNavSelection, loadFile: shell.loadFile, loadHome: shell.loadHome, loadPrototype: shell.loadPrototype,
      projectApiUrl: shell.projectApiUrl, normalizeNavPath: shell.normalizeNavPath,
      getReviewState: shell.getReviewState, loadPageReviewIntoForm: shell.loadPageReviewIntoForm,
      updateTreeReviewIcons: shell.updateTreeReviewIcons, getAppFrameContext: shell.getAppFrameContext,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.annotationState = mod.annotationState;
      shell.fetchAnnotations = mod.fetchAnnotations;
      shell.renderAnnotationsForPage = mod.renderAnnotationsForPage;
      shell.scheduleAnnotationsRender = mod.scheduleAnnotationsRender;
      shell.handleAppPositions = mod.handleAppPositions;
      shell.focusAnnotation = mod.focusAnnotation;
      shell.openAnnotationContext = mod.openAnnotationContext;
      shell.openAnnotationEditor = mod.openAnnotationEditor;
      shell.annotationPagePath = mod.annotationPagePath;
      shell.loadAnnotationsView = mod.loadAnnotationsView;
      shell.getAnnotationApi = mod.getAnnotationApi;
      shell.initAnnotations = mod.initAnnotations;
    },
  },
  {
    name: "review",
    path: "../views/review.js",
    // onReviewsChanged comes from work-tree.js's own exports, not the app shell — deps(shell)
    // alone can't produce it, so loadViewPlugins() passes it in as an extra argument (see this
    // contract's own apply signature) rather than pretending it's a shell callback.
    deps: (shell) => ({ updateTreeReviewIcons: shell.updateTreeReviewIcons, annotationPagePath: shell.annotationPagePath, loadFile: shell.loadFile }),
    apply(mod, shell, { onReviewsChanged } = {}) {
      mod.init({ ...this.deps(shell), onReviewsChanged });
      shell.fetchReviewList = mod.fetchReviewList;
      shell.renderReviewPickerHeader = mod.renderReviewPickerHeader;
      shell.initReviewPickerHeader = mod.initReviewPickerHeader;
      shell.showActiveReview = mod.showActiveReview;
      shell.hideActiveReview = mod.hideActiveReview;
      shell.loadPageReviewIntoForm = mod.loadPageReviewIntoForm;
      shell.updatePageReviewNav = mod.updatePageReviewNav;
      shell.savePageReview = mod.savePageReview;
      shell.openReview = mod.openReview;
      shell.deleteReview = mod.deleteReview;
      shell.editReview = mod.editReview;
      shell.setReviewLifecycleStatus = mod.setReviewLifecycleStatus;
      shell.showReviewCreateForm = mod.showReviewCreateForm;
      shell.initReviewWidgets = mod.initReviewWidgets;
      shell.restoreActiveReviewFromStorage = mod.restoreActiveReviewFromStorage;
      shell.reviewState = mod.reviewState;
    },
  },
  {
    name: "work-tree",
    path: "../views/work-tree.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, persistCurrentView: shell.persistCurrentView, syncBrowserHistory: shell.syncBrowserHistory, clearTracePanel: shell.clearTracePanel,
      loadFileDetails: shell.loadFileDetails, bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks, renderBreadcrumb: shell.renderBreadcrumb, setDocTabState: shell.setDocTabState,
      normalizeNavPath: shell.normalizeNavPath, loadHome: shell.loadHome,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.initWorkTreeFolders = mod.initWorkTreeFolders;
      shell.toggleWorkTreeFolder = mod.toggleWorkTreeFolder;
      shell.openWorkTreeItemDetail = mod.openWorkTreeItemDetail;
      // work-tree.js statically imports review.js's own exports directly (see this file's own
      // header comment) — onReviewsChanged is exposed here so the "review" contract above can be
      // wired to it despite review.js loading BEFORE work-tree.js in this list.
      shell._workTreeOnReviewsChanged = mod.onReviewsChanged;
    },
  },
  {
    // The App view's status block and Build/Test/Start buttons (views/app.md's {{appstatus}}).
    name: "app-run-view",
    path: "../views/app-run-view.js",
    deps: (shell) => ({ bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
    },
  },
];

// Loads every component plugin in COMPONENT_PLUGINS order, applying each one's deps/bindings
// against `shell` — app.js's loadComponentModules() is now just this call.
export async function loadComponentPlugins(shell) {
  for (const plugin of COMPONENT_PLUGINS) {
    const mod = await import(plugin.path);
    plugin.apply(mod, shell);
  }
}

// Loads every view plugin in VIEW_PLUGINS order. review's onReviewsChanged dependency on
// work-tree.js's own export (see the "review"/"work-tree" contracts above) means review can't be
// FULLY applied until after work-tree.js has loaded — but work-tree.js's init(deps) itself must
// run after review's init(deps) (review.js's reviewState/annotationPagePath capture). This loader
// resolves that by loading work-tree.js's module first (without applying it yet), then review
// (with the now-available onReviewsChanged), then finishing work-tree's own apply() — preserving
// the exact same net call order app.js's inline code used: annotations.init, review.init,
// work-tree.init.
export async function loadViewPlugins(shell) {
  const byName = Object.fromEntries(VIEW_PLUGINS.map((p) => [p.name, p]));
  for (const name of [
    "page-spec-view", "doc-viewer", "app-host", "prototype-view", "timeline-view", "current-releases-view", "product-dashboard",
    "entity-data-view", "use-case-run-view", "roles-notes-view", "concepts-view", "annotations", "app-run-view",
  ]) {
    const plugin = byName[name];
    const mod = await import(plugin.path);
    plugin.apply(mod, shell);
  }
  const workTreeMod = await import(byName["work-tree"].path);
  const reviewMod = await import(byName["review"].path);
  byName["review"].apply(reviewMod, shell, { onReviewsChanged: workTreeMod.onReviewsChanged });
  byName["work-tree"].apply(workTreeMod, shell);
}
