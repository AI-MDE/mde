// Link previews, after Quartz's popover previews: resting the pointer on a page link in the document
// (or in a stacked page) shows that page in a card beside the link, scrollable to read all of it. A
// link to a heading opens the card at that heading. Links in the card navigate as usual.
// The card goes when the pointer leaves both the link and the card, on any click, on Escape, when the
// page scrolls, and on navigation. Only with a real pointer, not on touch screens or narrow windows.
import { getCurrentPath } from "../services/router.js";
import { anchorOf } from "./page-render.js";

const SHOW_DELAY_MS = 350;
const HIDE_DELAY_MS = 200;
const GAP_PX = 6;
const EDGE_PX = 8;
const NARROW_PX = 800;
// Where a page link gets a preview: the document and the stacked pages, not the tree or the panels.
const SOURCES = "#doc, .stack-pane-body";

class LinkPreview {
  #renderer;
  #card = null;
  #inner = null;
  #link = null;     // the link whose card is shown
  #pending = null;  // the link whose card shows when the delay is over
  #showTimer = 0;
  #hideTimer = 0;
  #token = 0;       // bumped by every show and hide: a fetch that lands after either is dropped
  #pointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  constructor(renderer) {
    this.#renderer = renderer;
  }

  init() {
    this.#card = document.createElement("div");
    this.#card.className = "link-preview";
    this.#card.setAttribute("role", "tooltip");
    this.#card.hidden = true;
    this.#inner = document.createElement("div");
    this.#inner.className = "link-preview-inner";
    this.#card.appendChild(this.#inner);
    document.body.appendChild(this.#card);

    document.addEventListener("mouseover", (e) => this.#onOver(e));
    document.addEventListener("mouseout", (e) => this.#onOut(e));
    document.addEventListener("click", (e) => {
      if (!this.#card.contains(e.target) || e.target.closest("a")) this.hide();
    }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") this.hide(); });
    window.addEventListener("scroll", (e) => { if (!this.#card.contains(e.target)) this.hide(); }, true);
    window.addEventListener("workbench:navigate", () => this.hide());
  }

  #enabled() {
    return this.#pointer.matches && window.innerWidth >= NARROW_PX;
  }

  #linkFrom(target) {
    const link = target instanceof Element ? target.closest("a[data-workbench-file]") : null;
    return link && link.closest(SOURCES) && !this.#card.contains(link) ? link : null;
  }

  #inside(node) {
    return node instanceof Node && (this.#card.contains(node) || Boolean(this.#link?.contains(node)));
  }

  #onOver(e) {
    if (this.#inside(e.target)) { clearTimeout(this.#hideTimer); return; }
    const link = this.#linkFrom(e.target);
    if (!link || link === this.#pending || !this.#enabled()) return;
    clearTimeout(this.#showTimer);
    this.#pending = link;
    this.#showTimer = setTimeout(() => this.show(link), SHOW_DELAY_MS);
  }

  #onOut(e) {
    const to = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (this.#pending && this.#pending.contains(e.target) && !(to && this.#pending.contains(to))) {
      clearTimeout(this.#showTimer);
      this.#pending = null;
    }
    if (this.#link && this.#inside(e.target) && !this.#inside(to)) {
      clearTimeout(this.#hideTimer);
      this.#hideTimer = setTimeout(() => this.hide(), HIDE_DELAY_MS);
    }
  }

  async show(link) {
    this.#pending = null;
    const path = link.dataset.workbenchFile;
    if (!path || !link.isConnected || path === getCurrentPath()) return;
    const token = ++this.#token;
    let data;
    try {
      data = await this.#renderer.fetch(path);
    } catch {
      return; // no preview for a page that cannot be opened; clicking it says why
    }
    // Dropped when hidden meanwhile, or the pointer has left the link while it loaded.
    if (token !== this.#token || !link.isConnected || !link.matches(":hover")) return;
    this.#link = link;
    this.#renderer.render(this.#inner, data, path);
    this.#place(link);
    this.#inner.scrollTop = 0;
    const anchor = anchorOf(link);
    if (anchor) this.#renderer.scrollToAnchor(this.#inner, anchor);
    requestAnimationFrame(() => { if (token === this.#token) this.#card.classList.add("is-visible"); });
  }

  // Below the link, or above it when there is no room below; never past the window's edges.
  #place(link) {
    const card = this.#card;
    card.classList.remove("is-visible");
    card.hidden = false;
    const r = link.getBoundingClientRect();
    const w = card.offsetWidth, h = card.offsetHeight;
    let top = r.bottom + GAP_PX;
    if (top + h > window.innerHeight - EDGE_PX && r.top - GAP_PX - h >= EDGE_PX) top = r.top - GAP_PX - h;
    top = Math.max(EDGE_PX, Math.min(top, window.innerHeight - h - EDGE_PX));
    const left = Math.max(EDGE_PX, Math.min(r.left, window.innerWidth - w - EDGE_PX));
    card.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  hide() {
    clearTimeout(this.#showTimer);
    clearTimeout(this.#hideTimer);
    this.#pending = null;
    this.#token += 1;
    if (!this.#link) return;
    this.#link = null;
    this.#card.classList.remove("is-visible");
    this.#card.hidden = true;
    this.#inner.replaceChildren();
  }
}

export function initLinkPreview(renderer) {
  new LinkPreview(renderer).init();
}
