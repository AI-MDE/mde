// Stacked pages, after Quartz's stacked pages (Andy Matuschak's sliding panes). Opt-in: the ⫼ button
// in the document's toolbar, remembered in this browser. While on, a page link opens its page in a
// pane to the right of the page it was clicked in instead of replacing it, so a trail of pages reads
// left to right. A link in a pane closes the panes after that pane first. When the panes no longer
// fit, the earlier ones slide under the later ones down to a spine with their title; clicking a spine
// brings that page back into view.
// The document stays the first pane, and it is what the right panel, annotations and editing follow.
// A pane's ⤢ makes its page the document (the panes after it stay); any other navigation closes the
// panes. Ctrl/Cmd+click and middle click still open a tab (components/doc-tabs.js). Not on narrow
// windows, and not while a page mode is on (core/PageMode.js: annotating, suggesting), where a click
// in the page means something else.
import { getCurrentPath } from "../services/router.js";
import { escapeHtml } from "../services/dom.js";
import { anchorOf } from "./page-render.js";

const STORE = "mde-workbench:stacked-pages";
const MAX_PANES = 6;
const NARROW_PX = 800;
const SPINE_PX = 32;         // style.css --stack-spine-w
const COLLAPSED_PX = 48;     // a page showing less than this beyond its spine is collapsed to it

class PageStack {
  #renderer;
  #loadFile;
  #normalize;
  #enabled = false;
  #panes = [];       // { el, body, path }, left to right after the document
  #mainPath = null;  // the document's page
  #center = null;
  #body = null;
  #doc = null;
  #toggle = null;
  #mainSpine = null;
  #pageMode = null;

  constructor({ renderer, loadFile, normalizeNavPath = (p) => p, pageMode = null }) {
    this.#renderer = renderer;
    this.#pageMode = pageMode;
    this.#loadFile = loadFile;
    this.#normalize = (p) => String(normalizeNavPath(p) || "").replace(/^\.\//, "");
  }

  init() {
    this.#center = document.querySelector(".center");
    this.#body = this.#center?.querySelector(".doc-body") || null;
    this.#doc = document.getElementById("doc");
    this.#toggle = document.getElementById("docStackToggle");
    if (!this.#body || !this.#doc || !this.#toggle) return;

    this.#mainSpine = this.#spine();
    this.#mainSpine.classList.add("stack-main-spine");
    this.#mainSpine.addEventListener("click", () => this.#reveal(0));
    this.#body.insertBefore(this.#mainSpine, this.#doc);

    try { this.#enabled = localStorage.getItem(STORE) === "1"; } catch { /* storage blocked: off */ }
    this.#mainPath = getCurrentPath();
    this.#toggle.addEventListener("click", () => this.setEnabled(!this.#enabled));
    document.addEventListener("click", (e) => this.#onClick(e), true);
    window.addEventListener("workbench:navigate", (e) => this.#onNavigate(e.detail?.path ?? null));
    this.#body.addEventListener("scroll", () => this.#updateCollapsed(), { passive: true });
    window.addEventListener("resize", () => { if (window.innerWidth < NARROW_PX) this.clear(); else this.#updateCollapsed(); });
    this.#renderToggle();
  }

  setEnabled(on) {
    this.#enabled = on;
    try { localStorage.setItem(STORE, on ? "1" : "0"); } catch { /* this session only */ }
    if (!on) this.clear();
    this.#renderToggle();
  }

  clear() {
    for (const pane of this.#panes.splice(0)) pane.el.remove();
    this.#layout();
  }

  #renderToggle() {
    this.#toggle.classList.toggle("is-active", this.#enabled);
    this.#toggle.setAttribute("aria-pressed", String(this.#enabled));
    this.#toggle.title = this.#enabled
      ? "Stacked pages on: a link opens its page beside this one. Click to turn off."
      : "Stacked pages: open links beside this page instead of replacing it";
  }

  // The page at a place in the stack: 0 is the document, 1 the first pane.
  #pathAt(place) {
    return place === 0 ? this.#mainPath : this.#panes[place - 1]?.path ?? null;
  }

  #onClick(e) {
    if (!this.#enabled || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (window.innerWidth < NARROW_PX) return;
    if (this.#pageMode?.isOn()) return;
    const link = e.target instanceof Element ? e.target.closest("a[data-workbench-file]") : null;
    const origin = link?.closest("#doc, .stack-pane");
    if (!origin || !this.#body.contains(origin)) return;
    const place = origin === this.#doc ? 0 : this.#panes.findIndex((p) => p.el === origin) + 1;
    const path = link.dataset.workbenchFile;
    // A link to the page it is in is left to the page (an anchor in it).
    if (!path || this.#normalize(path) === this.#normalize(this.#pathAt(place))) return;
    e.preventDefault();
    e.stopPropagation();
    this.open(path, place, anchorOf(link));
  }

  // Opens the page in a pane right after the given place, closing the panes that were after it.
  async open(path, place, anchor = "") {
    const next = this.#panes[place];
    if (next && this.#normalize(next.path) === this.#normalize(path)) { this.#reveal(place + 1); return; }
    for (const pane of this.#panes.splice(place)) pane.el.remove();
    const pane = this.#createPane(path);
    this.#panes.push(pane);
    while (this.#panes.length > MAX_PANES) this.#panes.shift().el.remove();
    this.#layout();
    requestAnimationFrame(() => this.#body.scrollTo({ left: this.#body.scrollWidth, behavior: "smooth" }));
    await this.#fill(pane, anchor);
  }

  #spine() {
    const spine = document.createElement("button");
    spine.type = "button";
    spine.className = "stack-spine";
    spine.innerHTML = `<span class="stack-spine-title"></span>`;
    return spine;
  }

  #createPane(path) {
    const el = document.createElement("section");
    el.className = "stack-pane";
    el.dataset.path = path;
    const spine = this.#spine();
    el.innerHTML = `
      <header class="stack-pane-header">
        <span class="stack-pane-title"></span>
        <button type="button" class="stack-pane-open" title="Open as the document: the right panel follows it" aria-label="Open as the document">⤢</button>
        <button type="button" class="stack-pane-close" title="Close this page" aria-label="Close this page">×</button>
      </header>
      <article class="stack-pane-body"><p class="empty-state">Loading…</p></article>`;
    el.prepend(spine);
    const pane = { el, path, body: el.querySelector(".stack-pane-body") };
    this.#setTitle(pane, null);
    spine.addEventListener("click", () => this.#reveal(this.#panes.indexOf(pane) + 1));
    el.querySelector(".stack-pane-open").addEventListener("click", () => this.#loadFile(path));
    el.querySelector(".stack-pane-close").addEventListener("click", () => this.#close(pane));
    this.#body.appendChild(el);
    return pane;
  }

  #setTitle(pane, data) {
    const text = data ? this.#renderer.titleText(data, pane.path) : String(pane.path).split("/").pop();
    pane.el.querySelector(".stack-pane-title").innerHTML = data ? this.#renderer.titleHtml(data, pane.path) : escapeHtml(text);
    pane.el.querySelector(".stack-spine-title").textContent = text;
    pane.el.querySelector(".stack-spine").title = `Show ${text}`;
  }

  async #fill(pane, anchor) {
    let data;
    try {
      data = await this.#renderer.fetch(pane.path);
    } catch (err) {
      if (pane.el.isConnected) pane.body.innerHTML = `<p class="empty-state">Could not open “${escapeHtml(pane.path)}”: ${escapeHtml(String(err.message || err))}</p>`;
      return;
    }
    if (!pane.el.isConnected) return;
    this.#setTitle(pane, data);
    this.#renderer.render(pane.body, data, pane.path);
    if (anchor) this.#renderer.scrollToAnchor(pane.body, anchor);
  }

  #close(pane) {
    const at = this.#panes.indexOf(pane);
    if (at < 0) return;
    this.#panes.splice(at, 1);
    pane.el.remove();
    this.#layout();
  }

  // A navigation to a pane's page made it the document: the panes up to it go, the ones after stay.
  // The document reloading its own page (a rebuild) changes nothing; anything else closes the panes.
  #onNavigate(path) {
    const target = this.#normalize(path);
    if (target === this.#normalize(this.#mainPath)) return;
    this.#mainPath = path;
    const at = this.#panes.findIndex((p) => this.#normalize(p.path) === target);
    if (at < 0) { this.clear(); return; }
    for (const pane of this.#panes.splice(0, at + 1)) pane.el.remove();
    this.#layout();
    this.#body.scrollTo({ left: 0 });
  }

  #layout() {
    const stacked = this.#panes.length > 0;
    this.#center.classList.toggle("is-stacked", stacked);
    this.#body.classList.toggle("is-stacked", stacked);
    this.#panes.forEach((pane, i) => pane.el.style.setProperty("--stack-i", String(i + 1)));
    this.#updateCollapsed();
  }

  // A page is collapsed to its spine when the next page has slid over nearly all of it.
  #updateCollapsed() {
    const items = [this.#doc, ...this.#panes.map((p) => p.el)];
    items.forEach((el, i) => {
      const next = items[i + 1];
      const collapsed = Boolean(next) && next.getBoundingClientRect().left - el.getBoundingClientRect().left < SPINE_PX + COLLAPSED_PX;
      if (i > 0) { el.classList.toggle("is-collapsed", collapsed); return; }
      this.#body.classList.toggle("main-collapsed", collapsed);
      if (collapsed) {
        const title = document.getElementById("docTitle")?.textContent?.replace(/\s+/g, " ").trim() || "";
        this.#mainSpine.querySelector(".stack-spine-title").textContent = title;
        this.#mainSpine.title = `Show ${title}`;
      }
    });
  }

  // Scrolls so the page at that place shows whole, its earlier pages collapsed to their spines.
  // Every page is as wide as the document, so the page at place i starts at i widths.
  #reveal(place) {
    const width = this.#doc.offsetWidth;
    this.#body.scrollTo({ left: Math.max(0, place * (width - SPINE_PX)), behavior: "smooth" });
  }
}

export function initPageStack(deps) {
  new PageStack(deps).init();
}
