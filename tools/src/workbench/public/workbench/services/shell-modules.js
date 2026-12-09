// The shell's own modules (the core family in families.json): the tree, search, the document
// viewer, the Types/Tags/Graph views, file details, layout, theme and UI modes. app.js loads them
// here, before any plugin, and services/plugins.js lists plugin modules only
// (work/workbench enhancements.md, section 3.1.2, rule 2).
//
// Each contract has the same shape as a plugin contract: the module path, deps(shell) (what it
// needs from the shell) and apply(mod, shell) (what it hands back onto the shell).
//
// The core never needs a plugin to be present. Where a core module uses something a plugin
// supplies (plan-impact's badges, page-spec's panel inventory, the System tab's record, AI Assist's
// context), its deps hold a late-bound wrapper made by ShellModules.optional(): it calls the
// plugin's function once the plugin has put it on the shell, and returns a neutral value until then
// or when the plugin is not loaded. That is why the core can load first.
//
// Each view module registers its views in the shell's view registry (shell.views,
// services/view-registry.js) when it is applied: the shell opens addresses through it.

import { Scheme } from "./address.js";
import { ViewHost } from "./view-host.js";

export const SHELL_COMPONENTS = [
  {
    name: "theme",
    path: "../components/theme.js",
    deps: () => undefined,
    apply(mod, shell) {
      shell.initThemeToggle = mod.initThemeToggle;
      shell.applySessionTheme = mod.applySessionTheme;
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
    name: "tree-nav",
    path: "../components/tree-nav.js",
    deps: (shell) => ({
      getActiveMenu: shell.getActiveMenu, projectStorageScope: shell.projectStorageScope, setIndexStatus: shell.setIndexStatus,
      getChangedFiles: shell.getChangedFiles, showChanges: shell.showChanges,
      // Plan-impact badges come from the review family's plan-impact plugin.
      setPlanImpacts: ShellModules.optional(shell, "setPlanImpacts"),
      impactStatusForPath: ShellModules.optional(shell, "impactStatusForPath", ""),
      impactDetailForPath: ShellModules.optional(shell, "impactDetailForPath", null),
      impactStatusLabel: ShellModules.optional(shell, "impactStatusLabel", ""),
      impactChangeSummary: ShellModules.optional(shell, "impactChangeSummary", ""),
      loadFile: shell.loadFile, loadPrototype: shell.loadPrototype, getReviewState: shell.getReviewState,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadTree = mod.loadTree;
      shell.applyNavSelection = mod.applyNavSelection;
      shell.suppressNextReveal = mod.suppressNextReveal;
      shell.updateTreeReviewIcons = mod.updateTreeReviewIcons;
      shell.normalizeNavPath = mod.normalizeNavPath;
      shell.firstFilePathFromTree = mod.firstFilePathFromTree;
      shell.getTreeScrollContainer = mod.getTreeScrollContainer;
      shell.saveTreeViewport = mod.saveTreeViewport;
      shell.getCurrentTree = mod.getCurrentTree;
      shell.getCurrentDefaultFile = mod.getCurrentDefaultFile;
    },
  },
  {
    name: "file-details",
    path: "../components/file-details.js",
    deps: (shell) => ({
      bindWorkbenchFileLinks: shell.bindWorkbenchFileLinks,
      // The panel announces it is drawn (WorkbenchEvent.DetailsShown); components such as
      // annotations fill their sections in from that, and none is named here.
      extensions: shell.extensions,
    }),
    apply(mod, shell) {
      mod.init(this.deps(shell));
      shell.loadFileDetails = mod.loadFileDetails;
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

export const SHELL_VIEWS = [
  {
    name: "doc-viewer",
    path: "../views/doc-viewer.js",
    deps: (shell) => ({
      // loadFile opens any address another view is registered for through the registry.
      views: shell.views,
      syncBrowserHistory: shell.syncBrowserHistory, hideAppHost: shell.hideAppHost,
      bindKnownObjectLinks: shell.bindKnownObjectLinks, renderMermaid: shell.renderMermaid,
      loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection, normalizeNavPath: shell.normalizeNavPath,
      // The open document: announced to the components once it is on the screen.
      currentDocument: shell.currentDocument,
      // Supplied by plugins: the System tab, AI Assist, page-spec's panel inventory, plan-impact.
      setSystemTabRecord: ShellModules.optional(shell, "setSystemTabRecord"),
      setAssistContext: ShellModules.optional(shell, "setAssistContext"),
      renderPanelInventory: ShellModules.optional(shell, "renderPanelInventory"),
      impactDetailForPath: ShellModules.optional(shell, "impactDetailForPath", null),
      renderImpactDiffPreview: ShellModules.optional(shell, "renderImpactDiffPreview", null),
      // From the review family: what a commit changed in the open file. Absent, history rows are a list.
      showCommitDiff: ShellModules.optional(shell, "showCommitDiff"),
      canShowCommitDiff: () => typeof shell.showCommitDiff === "function",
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
      // The file view: every address no other view is registered for (a file, entity:…, page:…),
      // rendered by the server (/api/file).
      shell.views.register({ id: "file", scheme: Scheme.File, fallback: true, open: (address, options) => mod.loadFile(address.raw, options) });
      // The host for views on the view contract (services/view-host.js): the document panel, with
      // the document viewer's and the tree's chrome. hideAppHost comes from the running-app family
      // (or app.js's no-op), late-bound.
      shell.views.attachHost(new ViewHost({
        hideAppHost: (...a) => shell.hideAppHost?.(...a),
        syncBrowserHistory: shell.syncBrowserHistory, loadFileDetails: shell.loadFileDetails, applyNavSelection: shell.applyNavSelection,
        renderBreadcrumb: mod.renderBreadcrumb, clearTracePanel: mod.clearTracePanel, setDocTabState: mod.setDocTabState,
        bindWorkbenchFileLinks: mod.bindWorkbenchFileLinks, loadFile: mod.loadFile,
      }));
    },
  },
];

// The shell's views declared without their module (view-registry.js's `load`): each module is
// imported the first time one of its views is opened. Types, Tags and Graph (views/concepts-view.js).
const loadConceptViews = () => import("../views/concepts-view.js");
export const SHELL_LAZY_VIEWS = [
  { id: "types", scheme: Scheme.View, ids: ["types"], title: "Types", load: loadConceptViews },
  { id: "tags", scheme: Scheme.View, ids: ["tags"], title: "Tags", load: loadConceptViews },
  { id: "graph", scheme: Scheme.View, ids: ["graph"], title: "Graph", load: loadConceptViews },
  // The Workbench's own settings (views/settings-view.js), from the footer's Settings button.
  { id: "settings", scheme: Scheme.View, ids: ["settings"], title: "Settings", load: () => import("../views/settings-view.js") },
];

export class ShellModules {
  // A late-bound call to a function a plugin puts on the shell under `name`: the plugin's result
  // once it is there, `fallback` until then or when the plugin is not loaded.
  static optional(shell, name, fallback = undefined) {
    return (...args) => (typeof shell[name] === "function" ? shell[name](...args) : fallback);
  }

  static async loadComponents(shell) { await ShellModules.load(SHELL_COMPONENTS, shell); }

  static async loadViews(shell) {
    await ShellModules.load(SHELL_VIEWS, shell);
    for (const view of SHELL_LAZY_VIEWS) shell.views.register(view);
  }

  static async load(contracts, shell) {
    for (const contract of contracts) {
      const mod = await import(contract.path);
      contract.apply(mod, shell);
    }
  }
}
