// Document tabs: the center's tab bar, the pages the user holds open so they need not navigate back
// and forth. Every navigation goes through router.setCurrentPath, which announces it
// ("workbench:navigate"); the tabs follow it, so no view knows they exist.
//
//   - A plain navigation (a tree click, a link, a review's Prev/Next, Back) shows the page in the one
//     *preview* tab (italic, with a 📌), replacing what it showed: walking forty pages leaves one tab.
//   - A tab is *kept* (stays until closed) when the user clicks its 📌, double-clicks it,
//     double-clicks the page in the tree, opens the page with Ctrl/Cmd+click or a middle click, or
//     edits it, or a component starts work on it (WorkbenchEvent.PageWorkStarted: annotating,
//     suggesting). The next plain navigation then opens a new preview.
//   - A page already open in a tab activates that tab.
//   - Home is no tab: going there leaves every tab inactive.
//   - Each tab remembers its scroll position; the set is remembered per project, in this browser.
import { WorkbenchEvent } from "../core/extensions/WorkbenchEvent.js";

const STORE = "mde-workbench:tabs";
const MAX_TABS = 30;
const DOUBLE_CLICK_MS = 450;

let openPath = async () => {};
let normalize = (p) => String(p || "");
let scope = () => "default";
let state = { tabs: [], active: null };
let switching = null;      // the path a tab switch is opening (its navigation is not a new page)
let pendingNew = false;    // the next navigation opens a kept tab (Ctrl/Cmd+click, middle click)
let pendingTimer = null;
let seq = 0;

const norm = (p) => normalize(p).replace(/^\.\//, "");
const center = () => document.querySelector(".center");
const activeTab = () => state.tabs.find((t) => t.id === state.active) || null;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(`${STORE}:${scope()}`) || "null");
    if (saved && Array.isArray(saved.tabs)) {
      state = { tabs: saved.tabs.filter((t) => t && t.path).map((t) => ({ id: `t${++seq}`, path: t.path, raw: t.raw || t.path, title: t.title || "", icon: t.icon || "", kept: t.kept !== false, scroll: t.scroll || 0 })), active: null };
      // One preview at most, as the rules keep it.
      let preview = false;
      for (const t of state.tabs) { if (!t.kept) { if (preview) t.kept = true; preview = true; } }
    }
  } catch { /* blocked or corrupt: start empty */ }
}
function save() {
  try {
    localStorage.setItem(`${STORE}:${scope()}`, JSON.stringify({ tabs: state.tabs.map(({ path, raw, title, icon, kept, scroll }) => ({ path, raw, title, icon, kept, scroll })) }));
  } catch { /* storage blocked: tabs last this session only */ }
}

// A tab's name and icon: the tree's, when the page is in it; else the page's title; else its file name.
function describe(tab) {
  const link = [...document.querySelectorAll("a.file-link[data-path]")].find((a) => norm(a.dataset.path) === tab.path);
  const label = link?.querySelector(".file-link-label")?.textContent?.trim();
  if (label) { tab.title = label; tab.icon = link.querySelector(".tree-type-icon")?.textContent?.trim() || ""; return; }
  if (tab.id === state.active) {
    const title = document.getElementById("docTitle")?.textContent?.replace(/\s+/g, " ").trim();
    if (title && title !== "Select a file") { tab.title = title.length > 48 ? `${title.slice(0, 47)}…` : title; return; }
  }
  if (!tab.title) tab.title = tab.path.split("/").pop().replace(/\.(md|json)$/, "") || tab.path;
}
function refreshActive() {
  const tab = activeTab();
  if (!tab) return;
  const before = `${tab.title}|${tab.icon}`;
  describe(tab);
  if (`${tab.title}|${tab.icon}` !== before) { render(); save(); }
}

function rememberScroll() {
  const tab = activeTab(), c = center();
  if (tab && c) tab.scroll = c.scrollTop;
}
function restoreScroll(tab) {
  // The page renders after its navigation is announced: restore once it has had time to.
  const to = tab.scroll || 0;
  for (const ms of [0, 150, 500]) setTimeout(() => { if (state.active === tab.id && center()) center().scrollTop = to; }, ms);
}

function onNavigate(event) {
  const raw = event.detail?.path || null, path = norm(raw);
  const prev = activeTab();
  if (prev && prev.path !== path) rememberScroll();
  if (!path) { state.active = null; render(); return; }
  const fresh = pendingNew;
  pendingNew = false;
  if (switching === path) { switching = null; return; }
  switching = null;
  const open = state.tabs.find((t) => t.path === path);
  if (open) {
    if (fresh) open.kept = true;
    state.active = open.id;
  } else if (fresh) {
    const tab = { id: `t${++seq}`, path, raw, title: "", icon: "", kept: true, scroll: 0 };
    state.tabs.splice(prev ? state.tabs.indexOf(prev) + 1 : state.tabs.length, 0, tab);
    state.active = tab.id;
  } else {
    // The preview tab shows it: the active one if it is the preview, else the one preview there is
    // (moved beside the active tab), else a new preview beside the active tab.
    let preview = prev && !prev.kept ? prev : state.tabs.find((t) => !t.kept) || null;
    if (preview && preview !== prev) state.tabs.splice(state.tabs.indexOf(preview), 1);
    if (!preview || preview !== prev) {
      preview = preview || { id: `t${++seq}`, kept: false };
      state.tabs.splice(prev ? state.tabs.indexOf(prev) + 1 : state.tabs.length, 0, preview);
    }
    Object.assign(preview, { path, raw, title: "", icon: "", scroll: 0 });
    state.active = preview.id;
  }
  // Too many: the oldest beyond the limit go, never the active one.
  while (state.tabs.length > MAX_TABS) state.tabs.splice(state.tabs.findIndex((t) => t.id !== state.active), 1);
  const tab = activeTab();
  describe(tab);
  render();
  save();
  for (const ms of [200, 800]) setTimeout(refreshActive, ms);
}

async function activate(id) {
  const tab = state.tabs.find((t) => t.id === id);
  if (!tab || tab.id === state.active) return;
  rememberScroll();
  state.active = tab.id;
  switching = tab.path;
  render();
  save();
  await openPath(tab.raw || tab.path);
  restoreScroll(tab);
}

async function close(id) {
  const at = state.tabs.findIndex((t) => t.id === id);
  if (at < 0) return;
  const wasActive = state.tabs[at].id === state.active;
  state.tabs.splice(at, 1);
  if (!wasActive) { render(); save(); return; }
  const next = state.tabs[at] || state.tabs[at - 1] || null;
  state.active = null;
  if (next) await activate(next.id);
  else { render(); save(); await openPath(null); }
}

function keep(id = state.active) {
  const tab = state.tabs.find((t) => t.id === id);
  if (!tab || tab.kept) return;
  tab.kept = true;
  render();
  save();
}

// Tabs that share a name (README in several folders) each say where they are: the fewest trailing
// folders of their path that tell them apart ("README · markdown-dsl", "README · docs/archive").
// A page at the root says "/".
function whereLabels() {
  const out = new Map(), groups = new Map();
  for (const t of state.tabs) {
    const name = (t.title || t.path).toLowerCase();
    groups.set(name, [...(groups.get(name) || []), t]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const dirs = group.map((t) => t.path.split("/").slice(0, -1).filter((d) => d && d !== "." && d !== ".."));
    const longest = Math.max(1, ...dirs.map((d) => d.length));
    for (let k = 1; k <= longest; k++) {
      const labels = dirs.map((d) => (d.length ? d.slice(-k).join("/") : "/"));
      if (new Set(labels).size === labels.length || k === longest) { group.forEach((t, i) => out.set(t.id, labels[i])); break; }
    }
  }
  return out;
}

function render() {
  const bar = document.getElementById("docTabs");
  if (!bar) return;
  bar.hidden = state.tabs.length === 0;
  document.documentElement.style.setProperty("--doc-tabs-h", bar.hidden ? "0px" : `${bar.offsetHeight || 34}px`);
  const list = bar.querySelector(".doc-tabs-list");
  const where = whereLabels();
  list.replaceChildren(...state.tabs.map((t) => {
    const tab = document.createElement("div");
    tab.className = `doc-tab${t.id === state.active ? " active" : ""}${t.kept ? "" : " preview"}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(t.id === state.active));
    tab.tabIndex = t.id === state.active ? 0 : -1;
    tab.dataset.tabId = t.id;
    tab.title = `${t.title || t.path}\n${t.path}${t.kept ? "" : "\nPreview: the next page you open replaces it. 📌 or double-click to keep it."}`;
    const icon = document.createElement("span");
    icon.className = "doc-tab-icon";
    icon.textContent = t.icon || "📄";
    icon.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "doc-tab-name";
    name.textContent = t.title || t.path;
    if (where.has(t.id)) {
      const dir = document.createElement("span");
      dir.className = "doc-tab-where";
      dir.textContent = where.get(t.id);
      name.append(" ", dir);
    }
    tab.append(icon, name);
    if (!t.kept) {
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "doc-tab-keep";
      pin.textContent = "📌";
      pin.title = "Keep this tab open";
      pin.setAttribute("aria-label", `Keep ${t.title || t.path} open`);
      pin.tabIndex = -1;
      tab.appendChild(pin);
    }
    const x = document.createElement("button");
    x.type = "button";
    x.className = "doc-tab-close";
    x.textContent = "×";
    x.setAttribute("aria-label", `Close ${t.title || t.path}`);
    x.tabIndex = -1;
    tab.appendChild(x);
    return tab;
  }));
  list.querySelector(".doc-tab.active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  const menu = bar.querySelector(".doc-tabs-menu");
  if (menu) menu.hidden = state.tabs.length < 2;
}

// The ▾ menu: every tab by name, for when they no longer fit.
function toggleMenu(button) {
  const bar = document.getElementById("docTabs");
  let pop = bar.querySelector(".doc-tabs-popup");
  if (pop) { pop.remove(); button.setAttribute("aria-expanded", "false"); return; }
  pop = document.createElement("ul");
  pop.className = "doc-tabs-popup";
  pop.setAttribute("role", "menu");
  const where = whereLabels();
  for (const t of state.tabs) {
    const li = document.createElement("li");
    li.setAttribute("role", "menuitem");
    li.tabIndex = 0;
    li.dataset.tabId = t.id;
    li.className = t.id === state.active ? "active" : "";
    li.textContent = `${t.icon || "📄"} ${t.title || t.path}${where.has(t.id) ? ` · ${where.get(t.id)}` : ""}${t.kept ? "" : " (preview)"}`;
    pop.appendChild(li);
  }
  const closeAll = document.createElement("li");
  closeAll.setAttribute("role", "menuitem");
  closeAll.tabIndex = 0;
  closeAll.className = "doc-tabs-close-others";
  closeAll.textContent = "Close the other tabs";
  pop.appendChild(closeAll);
  bar.appendChild(pop);
  button.setAttribute("aria-expanded", "true");
  pop.addEventListener("click", (e) => {
    const li = e.target.closest("li");
    if (!li) return;
    pop.remove();
    button.setAttribute("aria-expanded", "false");
    if (li.classList.contains("doc-tabs-close-others")) { state.tabs = state.tabs.filter((t) => t.id === state.active); render(); save(); return; }
    activate(li.dataset.tabId);
  });
}

// The page a link or tree item opens, for Ctrl/Cmd+click, middle click, and a double-click in the tree.
function pathOf(target) {
  const link = target instanceof Element ? target.closest("a.file-link[data-path], [data-workbench-file], a.changes-path[data-path]") : null;
  return link ? (link.dataset.path || link.dataset.workbenchFile || null) : null;
}

export function initDocTabs(deps) {
  ({ openPath, normalizeNavPath: normalize, projectStorageScope: scope } = { ...{ normalizeNavPath: normalize, projectStorageScope: scope }, ...deps });
  const centerEl = center();
  if (!centerEl || document.getElementById("docTabs")) return;
  const bar = document.createElement("div");
  bar.id = "docTabs";
  bar.className = "doc-tabs";
  bar.hidden = true;
  bar.innerHTML = `<div class="doc-tabs-list" role="tablist" aria-label="Open pages"></div><button type="button" class="doc-tabs-menu" aria-label="All open pages" aria-haspopup="menu" aria-expanded="false" title="All open pages">▾</button>`;
  centerEl.insertBefore(bar, centerEl.firstChild);
  load();

  // A click on a tab activates it; a second click on the same tab soon after keeps it. The double
  // click is counted here, not left to the browser's dblclick: the bar may redraw between the two
  // clicks (a page's title arriving), and a redrawn tab is a new element the browser does not pair.
  const list = bar.querySelector(".doc-tabs-list");
  let lastClick = { id: null, at: 0 };
  list.addEventListener("click", (e) => {
    const tab = e.target.closest(".doc-tab");
    if (!tab) return;
    const id = tab.dataset.tabId;
    if (e.target.closest(".doc-tab-close")) { close(id); return; }
    if (e.target.closest(".doc-tab-keep")) { keep(id); return; }
    const now = Date.now();
    if (lastClick.id === id && now - lastClick.at < DOUBLE_CLICK_MS) { keep(id); lastClick = { id: null, at: 0 }; return; }
    lastClick = { id, at: now };
    activate(id);
  });
  list.addEventListener("auxclick", (e) => { const tab = e.target.closest(".doc-tab"); if (tab && e.button === 1) { e.preventDefault(); close(tab.dataset.tabId); } });
  list.addEventListener("keydown", (e) => {
    const tabs = [...list.querySelectorAll(".doc-tab")], at = tabs.indexOf(document.activeElement);
    if (at < 0) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); tabs[(at + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length].focus(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(tabs[at].dataset.tabId); }
    else if (e.key === "Delete") { e.preventDefault(); close(tabs[at].dataset.tabId); }
  });
  bar.querySelector(".doc-tabs-menu").addEventListener("click", (e) => toggleMenu(e.currentTarget));
  const closeMenu = () => { bar.querySelector(".doc-tabs-popup")?.remove(); bar.querySelector(".doc-tabs-menu").setAttribute("aria-expanded", "false"); };
  document.addEventListener("click", (e) => { if (!e.target.closest?.(".doc-tabs-menu, .doc-tabs-popup")) closeMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && bar.querySelector(".doc-tabs-popup")) closeMenu(); });

  window.addEventListener("workbench:navigate", onNavigate);

  // Ctrl/Cmd+click on a page link: the page's own handler navigates; it opens in a kept tab.
  document.addEventListener("click", (e) => {
    if (!(e.ctrlKey || e.metaKey) || !pathOf(e.target)) return;
    pendingNew = true;
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => { pendingNew = false; }, 2000);
  }, true);
  // A double-click on a page in the tree or a link: its first click opened it in the preview; keep it.
  document.addEventListener("dblclick", (e) => {
    const path = pathOf(e.target);
    if (!path || e.target.closest(".doc-tabs")) return;
    const tab = state.tabs.find((t) => t.path === norm(path));
    if (tab) keep(tab.id);
  });
  // Middle click on a page link: no handler navigates on it, so open it here, in a kept tab.
  document.addEventListener("auxclick", (e) => {
    const path = e.button === 1 ? pathOf(e.target) : null;
    if (!path || e.target.closest(".doc-tabs")) return;
    e.preventDefault();
    pendingNew = true;
    openPath(path);
  });
  document.addEventListener("mousedown", (e) => { if (e.button === 1 && pathOf(e.target)) e.preventDefault(); }); // no autoscroll

  // Working on a page keeps its tab: editing, annotating, suggesting.
  document.getElementById("docEditToggle")?.addEventListener("click", () => keep());
  deps.events?.on(WorkbenchEvent.PageWorkStarted, () => keep());

  // The page's title fills in after it loads: the active tab follows it.
  const title = document.getElementById("docTitle");
  if (title) new MutationObserver(() => refreshActive()).observe(title, { childList: true, characterData: true, subtree: true });
  window.addEventListener("resize", () => render());
  render();
}

// For tests and other modules: the tabs as they are.
export function docTabsState() { return { active: state.active, tabs: state.tabs.map(({ id, path, title, kept }) => ({ id, path, title, kept })) }; }
