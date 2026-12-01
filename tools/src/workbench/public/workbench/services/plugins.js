// Plugin contracts: the one place declaring which optional feature modules app.js loads, what
// each one needs from the app shell (its own callback functions — hideAppHost, setAssistContext,
// …), and what it hands back — the client-side counterpart to server/plugins.ts's per-group Ctx
// contracts. Plugin modules only: the shell's own (core) modules are in services/shell-modules.js,
// which app.js loads first, so every plugin here can rely on the core's bindings
// (families.json; work/workbench enhancements.md, section 3.1.2).
//
// Order matters (see each contract's own comment for why): ai-assist before the view modules
// (setAssistContext must be real before it's captured into their deps), annotations before review
// (reviewState/annotationPagePath capture-by-reference), review before work-tree (work-tree.js
// statically imports review.js's own exports directly).
//
// A deps(shell) read captures whatever the shell holds at that moment. For a binding supplied
// later in load order, app.js seeds the shell with a lazy wrapper — (...a) => loadFile(...a) over
// its own script-scope `let` — which the supplying module's apply() then replaces.
//
// A family can be switched off (services/families.js): its plugins are not loaded. A plugin that
// uses another family's binding reads it late and copes with its absence (see "review" and
// "annotations" below).

import { getCurrentPath } from "./router.js";
import { Scheme } from "./address.js";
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
    name: "app-host",
    path: "../views/app-host.js",
    deps: (shell) => ({
      exitDocEdit: shell.exitDocEdit, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      applyNavSelection: shell.applyNavSelection, getAnnotationState: shell.getAnnotationState,
      scheduleAnnotationsRender: shell.scheduleAnnotationsRender, handleAppPositions: shell.handleAppPositions,
      getAnnotationApi: shell.getAnnotationApi, openAnnotationEditor: shell.openAnnotationEditor,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.hideAppHost = mod.hideAppHost;
      shell.getAppFrameContext = mod.getAppFrameContext;
      shell.views.register({ id: "app", scheme: Scheme.View, ids: ["app"], open: (_address, options) => mod.loadApp(options) });
    },
  },
  {
    name: "prototype-view",
    path: "../views/prototype-view.js",
    deps: (shell) => ({
      exitDocEdit: shell.exitDocEdit, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      applyNavSelection: shell.applyNavSelection,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadPrototype = mod.loadPrototype;
      shell.views.register({ id: "prototype", scheme: Scheme.Prototype, open: (address, options) => mod.loadPrototype(address.id, options) });
    },
  },
  {
    name: "timeline-view",
    path: "../views/timeline-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      setDocTabState: shell.setDocTabState, applyNavSelection: shell.applyNavSelection, bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks,
      openReview: shell.openReview, setRightTab: shell.setRightTab, showPrPackageDialog: shell.showPrPackageDialog,
      showReviewCreateForm: shell.showReviewCreateForm,
      // A commit's file opens with what the commit changed in it: late-bound, review.js loads after this.
      loadFile: (...a) => shell.loadFile(...a),
      showCommitDiff: (...a) => shell.showCommitDiff?.(...a),
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.views.register({ id: "timeline", scheme: Scheme.View, ids: ["timeline"], open: (_address, options) => mod.loadTimelineView(options) });
    },
  },
  {
    name: "current-releases-view",
    path: "../views/current-releases-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, syncBrowserHistory: shell.syncBrowserHistory,
      renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails,
      setDocTabState: shell.setDocTabState, applyNavSelection: shell.applyNavSelection, bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks,
      vcsApiUrl: shell.vcsApiUrl,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.views.register({ id: "current", scheme: Scheme.View, ids: ["current"], open: (_address, options) => mod.loadCurrentChangesView(options) });
      shell.views.register({ id: "releases", scheme: Scheme.View, ids: ["releases"], open: (_address, options) => mod.loadReleasesView(options) });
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
    name: "roles-notes-view",
    path: "../views/roles-notes-view.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, syncBrowserHistory: shell.syncBrowserHistory, renderBreadcrumb: shell.renderBreadcrumb,
      clearTracePanel: shell.clearTracePanel, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection, setDocTabState: shell.setDocTabState, loadFile: shell.loadFile,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      // The tree's "roles:" and "notes:" leaves (NavigationService's dynamic sources) open these
      // editors, not a document: registered here, so the shell does not name them.
      shell.views.register({ id: "roles", scheme: "roles", open: (_address, options) => mod.loadRolesView(options) });
      shell.views.register({ id: "notes", scheme: "notes", open: (_address, options) => mod.loadNotesView(options) });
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
      hideAppHost: shell.hideAppHost, syncBrowserHistory: shell.syncBrowserHistory, renderBreadcrumb: shell.renderBreadcrumb, clearTracePanel: shell.clearTracePanel,
      loadFileDetails: shell.loadFileDetails, setDocTabState: shell.setDocTabState, applyNavSelection: shell.applyNavSelection, loadFile: shell.loadFile, loadHome: shell.loadHome, loadPrototype: shell.loadPrototype,
      projectApiUrl: shell.projectApiUrl, normalizeNavPath: shell.normalizeNavPath,
      getReviewState: shell.getReviewState, loadPageReviewIntoForm: shell.loadPageReviewIntoForm,
      updateTreeReviewIcons: shell.updateTreeReviewIcons,
      // From the running-app family, which may be off: then no live app is showing.
      getAppFrameContext: (...a) => (typeof shell.getAppFrameContext === "function" ? shell.getAppFrameContext(...a) : {}),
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
      shell.views.register({ id: "annotations", scheme: Scheme.View, ids: ["annotations"], open: (_address, options) => mod.loadAnnotationsView(options) });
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
    deps: (shell) => ({
      updateTreeReviewIcons: shell.updateTreeReviewIcons, loadFile: shell.loadFile,
      // From the annotations family, which may be off: then the open page's path, as the core knows it.
      annotationPagePath: (...a) => (typeof shell.annotationPagePath === "function" ? shell.annotationPagePath(...a) : shell.normalizeNavPath(getCurrentPath() || "")),
    }),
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
      shell.applyReviewLink = mod.applyReviewLink;
      shell.reviewState = mod.reviewState;
      // The file history's rows (the core's Details tab, Git history) show what a commit changed, with the review's diff.
      shell.showCommitDiff = mod.showCommitDiff;
    },
  },
  {
    name: "work-tree",
    path: "../views/work-tree.js",
    deps: (shell) => ({
      hideAppHost: shell.hideAppHost, syncBrowserHistory: shell.syncBrowserHistory, clearTracePanel: shell.clearTracePanel,
      loadFileDetails: shell.loadFileDetails, bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks, renderBreadcrumb: shell.renderBreadcrumb, setDocTabState: shell.setDocTabState,
      normalizeNavPath: shell.normalizeNavPath, loadHome: shell.loadHome,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.initWorkTreeFolders = mod.initWorkTreeFolders;
      shell.toggleWorkTreeFolder = mod.toggleWorkTreeFolder;
      // A review, release or issue opened in the main panel: work-item:<kind>/<id>.
      shell.views.register({
        id: "work-item", scheme: Scheme.WorkItem,
        open: (address) => {
          const slash = address.id.indexOf("/");
          return mod.openWorkTreeItemDetail(address.id.slice(0, slash), address.id.slice(slash + 1));
        },
      });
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
// against `shell`. app.js's loadComponentModules() calls it after the shell's own components.
// A plugin whose family is off (`families`, services/families.js) is not loaded: app.js keeps its
// own no-op defaults for what it would have handed back.
export async function loadComponentPlugins(shell, families) {
  for (const plugin of COMPONENT_PLUGINS) {
    if (!isLoaded(plugin, families)) continue;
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
// work-tree.init. A plugin whose family is off is not loaded (review and work-tree are one family).
export async function loadViewPlugins(shell, families) {
  const byName = Object.fromEntries(VIEW_PLUGINS.map((p) => [p.name, p]));
  for (const name of [
    "page-spec-view", "app-host", "prototype-view", "timeline-view", "current-releases-view", "product-dashboard",
    "roles-notes-view", "annotations", "app-run-view",
  ]) {
    const plugin = byName[name];
    if (!isLoaded(plugin, families)) continue;
    const mod = await import(plugin.path);
    plugin.apply(mod, shell);
  }
  if (!isLoaded(byName["review"], families) || !isLoaded(byName["work-tree"], families)) return;
  const workTreeMod = await import(byName["work-tree"].path);
  const reviewMod = await import(byName["review"].path);
  byName["review"].apply(reviewMod, shell, { onReviewsChanged: workTreeMod.onReviewsChanged });
  byName["work-tree"].apply(workTreeMod, shell);
}

// Whether a plugin's family is on. Without `families` (none read yet), every plugin loads.
function isLoaded(plugin, families) {
  return !families || families.isModuleOn(plugin.path);
}
