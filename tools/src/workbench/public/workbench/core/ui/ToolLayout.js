// The Workbench customizer's model, client side: how the tools in the page's named blocks (Slot.js)
// are arranged for this Workbench. workbench.config.json's "tools" (src/server/tool-layout.ts)
// keeps only what differs from each tool's own place:
//   { "document-tools": { "core.contents": { "order": 5 }, "entity-data-live": { "hidden": true } } }
//
// A tool is every element of a block with the same data-slot-item: the core's are written in
// index.html (data-slot-item, data-slot-label, data-slot-order), a component's are its slot
// contribution (PageSlots.js tags them). Its own place is the order it was written or registered
// with; the arrangement may move it or hide it. Hidden is an attribute (data-slot-hidden) that
// style.css hides with !important, so a tool that shows and hides itself (Live, Edit) stays hidden.
//
// Applied by PageSlots.mount() once the components' tools are in the page, and again whenever the
// arrangement changes (NavPreferences: on load, and when Settings saves it).
import { DEFAULT_SLOT_ORDER } from "./Slot.js";

export class ToolLayout {
  /** The one arrangement of this page (set by NavPreferences, applied by PageSlots and Settings). */
  static shared = new ToolLayout();

  constructor(arrangement = {}) {
    /** @type {Record<string, Record<string, { hidden?: true, order?: number }>>} */
    this.arrangement = ToolLayout.#clean(arrangement);
  }

  /** Takes a new arrangement (the server's `display.tools`). */
  update(arrangement) {
    this.arrangement = ToolLayout.#clean(arrangement);
    return this;
  }

  /** The tool's position: the arrangement's, else its own. */
  orderOf(block, id, own) {
    const order = this.arrangement[block]?.[id]?.order;
    return Number.isFinite(order) ? order : own;
  }

  isHidden(block, id) {
    return this.arrangement[block]?.[id]?.hidden === true;
  }

  /** Puts every block's tools in their places, shown or hidden, in `root` (the page). */
  apply(root) {
    for (const slot of root.querySelectorAll("[data-slot]")) {
      const block = slot.dataset.slot;
      const children = [...slot.children];
      for (const element of children) {
        const id = element.dataset.slotItem;
        if (!id) continue;
        if (element.dataset.slotOwnOrder === undefined) element.dataset.slotOwnOrder = String(ToolLayout.#ownOrderOf(element));
        element.dataset.slotOrder = String(this.orderOf(block, id, Number(element.dataset.slotOwnOrder)));
        element.toggleAttribute("data-slot-hidden", this.isHidden(block, id));
      }
      const sorted = children
        .map((element, index) => ({ element, index, order: ToolLayout.#placedOrderOf(element) }))
        .sort((a, b) => a.order - b.order || a.index - b.index)
        .map(({ element }) => element);
      // Moved only when the order changed: moving a node takes the focus off it.
      if (sorted.some((element, index) => element !== children[index])) slot.append(...sorted);
    }
  }

  /**
   * Every block of the page and its tools, in their places: what the Settings page lists.
   * @returns {{ block: string, tools: { id: string, label: string, family: string, ownOrder: number, order: number, hidden: boolean }[] }[]}
   */
  describe(root) {
    this.apply(root);
    return [...root.querySelectorAll("[data-slot]")].map((slot) => {
      const tools = new Map();
      for (const element of slot.children) {
        const id = element.dataset.slotItem;
        if (!id || tools.has(id)) continue;
        tools.set(id, {
          id,
          label: element.dataset.slotLabel || element.getAttribute("title") || id,
          family: element.dataset.family || "shell",
          ownOrder: Number(element.dataset.slotOwnOrder),
          order: ToolLayout.#placedOrderOf(element),
          hidden: element.hasAttribute("data-slot-hidden"),
        });
      }
      return { block: slot.dataset.slot, tools: [...tools.values()] };
    });
  }

  /**
   * The arrangement for a block whose tools the user put in `rows` order, with `hidden` ones:
   * nothing when that is every tool's own place and none is hidden; otherwise each tool hidden, and,
   * when the order is not their own, every tool's new position (10, 20, …).
   * @param {{ id: string, ownOrder: number, hidden: boolean }[]} rows
   */
  static blockArrangement(rows) {
    const own = [...rows].map((row, index) => ({ row, index })).sort((a, b) => a.row.ownOrder - b.row.ownOrder || a.index - b.index).map(({ row }) => row.id);
    const moved = rows.some((row, index) => row.id !== own[index]);
    const tools = {};
    rows.forEach((row, index) => {
      const placement = {};
      if (row.hidden) placement.hidden = true;
      if (moved) placement.order = (index + 1) * 10;
      if (Object.keys(placement).length) tools[row.id] = placement;
    });
    return tools;
  }

  static #ownOrderOf(element) {
    const order = Number(element.dataset.slotOrder);
    return Number.isFinite(order) && element.dataset.slotOrder !== "" ? order : DEFAULT_SLOT_ORDER;
  }

  static #placedOrderOf(element) {
    const order = Number(element.dataset?.slotOrder);
    return Number.isFinite(order) && element.dataset?.slotOrder !== undefined && element.dataset.slotOrder !== "" ? order : DEFAULT_SLOT_ORDER;
  }

  static #clean(arrangement) {
    return arrangement && typeof arrangement === "object" && !Array.isArray(arrangement) ? arrangement : {};
  }
}
