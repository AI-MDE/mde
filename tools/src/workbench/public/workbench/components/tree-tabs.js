// The left panel's tabs and parts, as the navigation file says (navigation.yaml,
// src/services/navigation/NavigationModel.ts; /api/tree's `layout`):
//   tabs     a tree tab shows the tree's sections tagged with its id; an activity tab (only views
//            and lists) shows index.html's #leftWorkSection, with the items it names;
//   panel    the parts shown (notes, find, type-filter, status-filter, tabs, buttons);
//   buttons  the buttons shown below the tree.
// What the file leaves out is hidden by one stylesheet. A project whose workbench.json writes its
// own "navigation" has no layout: its sections go by label ("Method" and "MDE Docs" to Method).
// The active tab is remembered per project; opening a page in another tab's tree switches to it.

import { Slot } from "../core/ui/Slot.js";

const STORAGE_KEY = "mde-workbench:tree-tab";
const STYLE_ID = "navLayoutStyle";

// What each name in the file is on the page. "notes" is the slot above the tree, where components
// put their counts (annotations' count of notes).
const PANEL_SELECTORS = {
  notes: `[data-slot="${Slot.TreeTools}"] > *`,
  find: ".tree-filter > .tree-filter-row:first-child",
  "type-filter": "#treeFilterType",
  "status-filter": "#treeFilterStatus",
  tabs: "#treeTabs",
  buttons: ".panel-buttons",
};
const BUTTON_SELECTORS = { types: "#typesNav", tags: "#tagsNav", graph: "#graphNav", settings: "#settingsNav" };
const ACTIVITY_SELECTORS = {
  timeline: "#timelineNav",
  reviews: "#reviewsNav, #reviewsNavChildren",
  releases: "#releasesNav, #releasesNavChildren",
  "git-issues": "#gitIssuesNav, #gitIssuesNavChildren",
};
// The activity section and the family it belongs to (no activity tab when the family is off).
const ACTIVITY_SECTION = { id: "leftWorkSection", family: "review" };

// Without a navigation file (workbench.json's own navigation): the tabs the label rule gives.
const LABEL_LAYOUT = {
  tabs: [
    { id: "application", label: "Application", kind: "tree" },
    { id: "method", label: "Method", kind: "tree" },
    { id: "activity", label: "Activity", kind: "activity", shows: Object.keys(ACTIVITY_SELECTORS) },
  ],
  panel: Object.keys(PANEL_SELECTORS),
  buttons: Object.keys(BUTTON_SELECTORS),
};
const METHOD_SECTIONS = new Set(["method", "mde docs"]);

const key = (p) => String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");

export class TreeTabs {
  // onChange(): called after the active tab changes, to show its tree.
  constructor({ onChange }) {
    this.onChange = onChange;
    this.layout = LABEL_LAYOUT;
    this.fromFile = false;
    this.active = this.stored() || "application";
  }

  // The layout /api/tree sent; null: workbench.json's own navigation, by label.
  setLayout(layout) {
    this.fromFile = Boolean(layout);
    this.layout = layout || LABEL_LAYOUT;
    this.writeStyle();
  }

  storageKey() { return `${STORAGE_KEY}:${document.body?.dataset.projectRoot || ""}`; }

  stored() {
    try { return localStorage.getItem(this.storageKey()); } catch { return null; }
  }

  tab(id) { return this.layout.tabs.find((t) => t.id === id) || null; }

  // A top-level section's tab: as the file tagged it, else by its label.
  tabOf(node) {
    if (node.tab) return node.tab;
    return METHOD_SECTIONS.has(String(node.label || node.name || "").trim().toLowerCase()) ? "method" : "application";
  }

  // The active tab's top-level sections; none on an activity tab. A tree tab with none falls back
  // to the whole tree, so the tree is never empty for want of a tab.
  select(tree) {
    if (this.tab(this.active)?.kind === "activity") return [];
    const nodes = (tree || []).filter((node) => this.tabOf(node) === this.active);
    return nodes.length ? nodes : tree || [];
  }

  // The tabs to show, in the file's order: a tree tab with sections; an activity tab whose section
  // is on the page and whose family is on.
  present(tree) {
    const familiesOff = (document.body?.dataset.familiesOff || "").split(/\s+/);
    return this.layout.tabs.filter((tab) => {
      if (tab.kind === "activity") return Boolean(document.getElementById(ACTIVITY_SECTION.id)) && !familiesOff.includes(ACTIVITY_SECTION.family);
      return (tree || []).some((node) => this.tabOf(node) === tab.id);
    });
  }

  // Makes `tab` active; `quiet`: the caller shows its tree itself. Returns whether it changed.
  set(tab, { quiet = false } = {}) {
    if (tab === this.active || !this.tab(tab)) return false;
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
    const node = (tree || []).find(holds);
    return node ? this.tabOf(node) : null;
  }

  // The tab bar: hidden when there is only one tab to show.
  render(container, tree) {
    if (!container) return;
    const tabs = this.present(tree);
    if (tabs.length && !tabs.some((t) => t.id === this.active)) this.active = tabs[0].id;
    container.hidden = tabs.length < 2;
    container.replaceChildren(...tabs.map((tab) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tree-tab";
      button.setAttribute("role", "tab");
      button.dataset.tab = tab.id;
      button.textContent = tab.label;
      button.addEventListener("click", () => this.set(tab.id));
      return button;
    }));
    this.applyScopes();
  }

  // The activity section shows on an activity tab; a tab with no tree hides the tree and its filters.
  applyScopes() {
    const activity = this.tab(this.active)?.kind === "activity";
    const section = document.getElementById(ACTIVITY_SECTION.id);
    if (section) section.hidden = !activity;
    if (document.body) document.body.dataset.treeTab = activity ? "activity" : this.active;
    document.querySelectorAll(".tree-tab").forEach((button) => {
      const on = button.dataset.tab === this.active;
      button.classList.toggle("active", on);
      button.setAttribute("aria-selected", String(on));
    });
  }

  // Hides what the file leaves out: panel parts, buttons, and the activity items no tab names.
  writeStyle() {
    const shown = new Set(this.layout.tabs.filter((t) => t.kind === "activity").flatMap((t) => t.shows || []));
    const selectors = [
      ...Object.entries(PANEL_SELECTORS).filter(([name]) => !this.layout.panel.includes(name)).map(([, s]) => s),
      ...Object.entries(BUTTON_SELECTORS).filter(([name]) => !this.layout.buttons.includes(name)).map(([, s]) => s),
      ...Object.entries(ACTIVITY_SELECTORS).filter(([name]) => !shown.has(name)).map(([, s]) => s),
    ];
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = selectors.length ? `${selectors.join(",\n")} { display: none !important; }\n` : "";
  }
}
