// Fills the page's slots (Slot.js) with what the components contributed, and links the components'
// stylesheets. app.js calls mount() once, after the components have registered and before their
// startup runs, so a component's startup finds its own elements in the page.
//
// Each element added is tagged with its owner (data-family="<family id>"), its contribution
// (data-slot-item="<id>") and the contribution's `label` (data-slot-label, what the customizer
// lists), so the family-off rule in style.css hides it, and tests can find it. Within a slot,
// contributions sit in `order` (lower first); markup written in index.html inside a slot counts as
// order 100, so a component can go before or after it. Once every tool is in, the Workbench's
// arrangement of them (ToolLayout.js, the customizer) moves and hides them.
import { DEFAULT_SLOT_ORDER } from "./Slot.js";
import { ToolLayout } from "./ToolLayout.js";

export { DEFAULT_SLOT_ORDER };

export class PageSlots {
  /**
   * @param {Document} document
   * @param {import("../extensions/ClientExtensions.js").ClientExtensions} extensions
   */
  constructor(document, extensions) {
    this.document = document;
    this.extensions = extensions;
  }

  /** Links each contributed stylesheet once, then adds each slot contribution to its slot. */
  mount() {
    this.#linkStyles();
    for (const { owner, contribution } of this.extensions.slots.entries) {
      try { this.#place(owner, contribution); } catch (error) { console.error(`[workbench] slot item ${contribution?.id} of ${owner} failed:`, error); }
    }
    ToolLayout.shared.apply(this.document);
  }

  #linkStyles() {
    const linked = new Set([...this.document.querySelectorAll("link[rel=stylesheet]")].map((link) => link.getAttribute("href")));
    for (const { owner, contribution: href } of this.extensions.styles.entries) {
      if (linked.has(href)) continue;
      const link = this.document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.dataset.family = owner;
      this.document.head.appendChild(link);
      linked.add(href);
    }
  }

  #place(owner, contribution) {
    const slot = this.document.querySelector(`[data-slot="${contribution.slot}"]`);
    if (!slot) throw new Error(`the page has no slot "${contribution.slot}"`);
    const rendered = contribution.render();
    const elements = (Array.isArray(rendered) ? rendered : [rendered]).filter(Boolean);
    const order = Number.isFinite(contribution.order) ? contribution.order : DEFAULT_SLOT_ORDER;
    const after = [...slot.children].find((child) => PageSlots.#orderOf(child) > order) || null;
    for (const element of elements) {
      element.dataset.family = owner;
      element.dataset.slotItem = contribution.id;
      if (contribution.label) element.dataset.slotLabel = contribution.label;
      element.dataset.slotOrder = String(order);
      slot.insertBefore(element, after);
    }
  }

  /** Builds elements from a component's own markup: the top-level elements of `html`, in order. */
  static elementsFrom(document, html) {
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    return [...template.content.children];
  }

  static #orderOf(element) {
    const order = Number(element.dataset?.slotOrder);
    return Number.isFinite(order) ? order : DEFAULT_SLOT_ORDER;
  }
}

