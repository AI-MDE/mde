// The view contract (work/workbench enhancements.md, section 5.9, item 3), on the shell's side.
//
// A view is { id, scheme, ids?, title?, mount(host, context) } registered in the view registry.
// It draws only inside `host` (the document panel) and returns a handle:
//   { title?, ready?, canReload?(), dispose?() }
//   title      the toolbar title (else the view's own `title`);
//   ready      a promise settled once its first content is drawn (opening waits for it);
//   canReload  (paths) false while reloading would lose work, or when nothing it shows changed (the router asks
//              before a live refresh, with the files changed: null when they aren't known);
//   dispose    called when the page is left: release what mount took (a canvas, listeners).
// The context carries what a view may use, and nothing of the shell's own:
//   { address, signal, isCurrent(), fetchJson(url), open(location), bindFileLinks(element) }
//   signal and isCurrent() follow the router: a view left while loading stops drawing.
//
// ViewHost does what every view repeated before: take the route and the browser history, clear the
// right panel's details and the breadcrumb, set the title, select the page in the tree, and dispose
// the view when the page is left.

import { setCurrentPath } from "./router.js";
import { getJson } from "./api-client.js";

export class ViewHost {
  // `shell`: the shell's functions the chrome needs (the document viewer's and the tree's).
  constructor(shell) {
    this.shell = shell;
  }

  document() { return document.getElementById("doc"); }

  async show(view, address, options = {}) {
    const { shell } = this;
    const historyMode = options.historyMode || "push";
    const location = String(address);
    shell.hideAppHost?.();
    const route = setCurrentPath(location);
    shell.syncBrowserHistory(location, historyMode);
    shell.renderBreadcrumb("");
    shell.clearTracePanel();
    shell.loadFileDetails("", { force: true });
    shell.setDocTabState({ path: null, isSpec: false });
    shell.applyNavSelection();

    const host = this.document();
    host.innerHTML = "";
    const context = {
      address,
      signal: route.signal,
      isCurrent: () => route.isCurrent(),
      fetchJson: (url) => getJson(url, { signal: route.signal }),
      open: (target) => shell.loadFile(target),
      bindFileLinks: (element) => shell.bindWorkbenchFileLinks(element),
    };
    const handle = view.mount(host, context) || {};
    const title = document.getElementById("docTitle");
    if (title) title.textContent = handle.title ?? view.title ?? "";
    route.onDispose(() => handle.dispose?.());
    if (typeof handle.canReload === "function") route.canReload = handle.canReload;
    await handle.ready;
  }
}
