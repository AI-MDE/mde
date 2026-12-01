// The left panel's tabs (work/navigation proposal). Application holds the project's own sections
// (Specs, Docs, App, Work, Evidence, …); Method holds the Method and MDE's own documentation; the
// tree (components/tree-nav.js) shows the active tab's sections only. Activity holds no tree: it
// shows Timeline, Reviews, Releases and Git Issues (index.html's #leftWorkSection).
//
// Until navigation.yaml says which section is in which tab, a top-level section goes by its label:
// "Method" and "MDE Docs" are Method's, everything else Application's. Chrome tagged
// data-tab-scope="<tab>" (the Work section's Timeline, Reviews, Releases, Git Issues) shows only on
// that tab. The active tab is remembered per project. Opening a page in the other tab's tree
// (a link, a search result, back/forward) switches to that tab, so the page is always in sight.

export const TreeTab = { Application: "application", Method: "method", Activity: "activity" };

const TAB_LABELS = { [TreeTab.Application]: "Application", [TreeTab.Method]: "Method", [TreeTab.Activity]: "Activity" };
// Tabs that hold no tree but the chrome scoped to them (data-tab-scope): Activity's Timeline,
// Reviews, Releases and Git Issues (the review family's; no tab when it is off).
const CHROME_TABS = { [TreeTab.Activity]: { section: "leftWorkSection", family: "review" } };
const METHOD_SECTIONS = new Set(["method", "mde docs"]);
const STORAGE_KEY = "mde-workbench:tree-tab";

const key = (p) => String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");

export class TreeTabs {
  // onChange(): called after the active tab changes, to show its tree.
  constructor({ onChange }) {
    this.onChange = onChange;
    this.active = this.stored() || TreeTab.Application;
  }

  storageKey() { return `${STORAGE_KEY}:${document.body?.dataset.projectRoot || ""}`; }

  stored() {
    try { const tab = localStorage.getItem(this.storageKey()); return Object.values(TreeTab).includes(tab) ? tab : null; }
    catch { return null; }
  }

  static tabOf(node) {
    return METHOD_SECTIONS.has(String(node.label || node.name || "").trim().toLowerCase()) ? TreeTab.Method : TreeTab.Application;
  }

  // The active tab's top-level sections; none on a tab that holds no tree (Activity). A tree tab
  // with none (a project with no Method folder) falls back to the whole tree.
  select(tree) {
    if (CHROME_TABS[this.active]) return [];
    const nodes = (tree || []).filter((node) => TreeTabs.tabOf(node) === this.active);
    return nodes.length ? nodes : tree || [];
  }

  // The tabs to show, in order: each tree tab with sections, and each chrome tab whose section is
  // on the page and whose family is on.
  present(tree) {
    const familiesOff = (document.body?.dataset.familiesOff || "").split(/\s+/);
    return Object.values(TreeTab).filter((tab) => {
      const chrome = CHROME_TABS[tab];
      if (chrome) return Boolean(document.getElementById(chrome.section)) && !familiesOff.includes(chrome.family);
      return (tree || []).some((node) => TreeTabs.tabOf(node) === tab);
    });
  }

  // Makes `tab` active; `quiet`: the caller shows its tree itself. Returns whether it changed.
  set(tab, { quiet = false } = {}) {
    if (tab === this.active || !Object.values(TreeTab).includes(tab)) return false;
    this.active = tab;
    try { localStorage.setItem(this.storageKey(), tab); } catch { /* not remembered */ }
    this.applyScopes();
    if (!quiet) this.onChange?.();
    return true;
  }

  // The tab whose tree lists this file; null when no tab's does.
  tabHolding(tree, path) {
    const target = key(path);
    if (!target) return null;
    const holds = (node) => (node.files || []).some((f) => key(f.path) === target) || (node.folders || []).some(holds);
    return (tree || []).find(holds) ? TreeTabs.tabOf((tree || []).find(holds)) : null;
  }

  // The tab bar: hidden when there is only one tab to show.
  render(container, tree) {
    if (!container) return;
    const tabs = this.present(tree);
    if (tabs.length && !tabs.includes(this.active)) this.active = tabs[0];
    container.hidden = tabs.length < 2;
    container.replaceChildren(...tabs.map((tab) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tree-tab";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(tab === this.active));
      button.classList.toggle("active", tab === this.active);
      button.dataset.tab = tab;
      button.textContent = TAB_LABELS[tab];
      button.addEventListener("click", () => this.set(tab));
      return button;
    }));
    this.applyScopes();
  }

  // Chrome scoped to a tab shows only on it.
  applyScopes() {
    document.querySelectorAll("[data-tab-scope]").forEach((el) => { el.hidden = el.dataset.tabScope !== this.active; });
    // A tab with no tree hides the tree and its filters (style.css, body[data-tree-tab]).
    if (document.body) document.body.dataset.treeTab = this.active;
    document.querySelectorAll(".tree-tab").forEach((button) => {
      const active = button.dataset.tab === this.active;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
  }
}
