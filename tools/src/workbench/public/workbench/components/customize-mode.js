// Customize mode: the Workbench's tools arranged on the live page (the customizer's release 2,
// specs/design/workbench/customizer.md). The same model as Settings → Tools: each block's tools in
// order, shown or hidden (core/ui/ToolLayout.js), saved for the whole Workbench in
// workbench.config.json's "tools".
//
// While on: a bar at the top (Save, Cancel); each block starts with its name; every tool shows by
// its first element (its handle), outlined, even one its own rule hides now; a hidden tool shows
// faded. Drag a tool within its block to move it; click it (or Space, Enter) to hide or show it;
// the arrow keys move a focused tool. No click reaches a tool while customizing. Escape cancels.
// Each change is applied at once, as a working arrangement in place of the saved one.
import { getJson, putJson } from "../services/api-client.js";
import { NavPreferences } from "../services/nav-preferences.js";
import { ToolLayout } from "../core/ui/ToolLayout.js";
import { Slot, SlotInfo } from "../core/ui/Slot.js";

const API = "/api/workbench-settings";
/** The page mode while customizing (core/PageMode.js). */
const CUSTOMIZE_MODE = "customize";
// Blocks whose tools sit one under the other: a drop past a tool's middle is measured downwards.
const VERTICAL_BLOCKS = new Set([Slot.DetailsSections, Slot.PanelSections]);

export class CustomizeMode {
  /** The page's one Customize mode (app.js creates it; Settings → Tools starts it). */
  static shared = null;

  /**
   * @param {{ document: Document, pageMode?: import("../core/PageMode.js").PageMode | null }} deps
   */
  constructor({ document, pageMode = null }) {
    this.document = document;
    this.pageMode = pageMode;
    this.canSave = false;
    /** What the file says ("tools"), as last read or saved. */
    this.saved = {};
    /** While customizing: each block's tools in order, { id, ownOrder, hidden }. */
    this.rows = null;
    this.bar = null;
    this.dragged = null;
    this.listeners = [];
  }

  get active() { return this.rows !== null; }

  /** Offers Customize in the footer, unless the Workbench is a read-only site. */
  async init() {
    await this.#readSettings();
    const button = this.document.getElementById("customizeBtn");
    if (!button) return;
    button.hidden = !this.canSave;
    button.addEventListener("click", () => this.start());
  }

  async start() {
    if (this.active) return;
    await this.#readSettings();
    if (!this.canSave || this.active) return;
    const blocks = ToolLayout.shared.describe(this.document);
    this.rows = new Map(blocks.map(({ block, tools }) => [block, tools.map(({ id, ownOrder, hidden }) => ({ id, ownOrder, hidden }))]));
    this.document.body.dataset.customizing = "on";
    this.pageMode?.enter(CUSTOMIZE_MODE);
    this.#decorate();
    this.#showBar();
    this.#listen();
    this.#preview();
    this.document.querySelector("[data-customize-handle]")?.focus();
  }

  /** Puts the page back as saved, and leaves. */
  cancel() {
    if (!this.active) return;
    this.#end();
    ToolLayout.shared.apply(this.document);
  }

  /** Saves the arrangement for the whole Workbench, and leaves; a refused save stays, saying why. */
  async save() {
    if (!this.active) return;
    this.#status("Saving…");
    try {
      const state = await putJson(API, { tools: this.#arrangement({ keepAbsent: true }) });
      this.saved = state?.display?.tools || {};
      this.#end();
      NavPreferences.apply(state);
    } catch (error) {
      this.#status(`Not saved: ${CustomizeMode.#message(error)}`);
    }
  }

  // ---- the working arrangement ------------------------------------------------------------------

  toggle(block, id) {
    const row = this.rows?.get(block)?.find((r) => r.id === id);
    if (!row) return;
    row.hidden = !row.hidden;
    this.#preview({ block, id });
  }

  /** Moves a tool by `step` places within its block (−1 earlier, +1 later). */
  step(block, id, step) {
    const rows = this.rows?.get(block);
    const from = rows?.findIndex((r) => r.id === id) ?? -1;
    const to = from + step;
    if (from < 0 || to < 0 || to >= rows.length) return;
    rows.splice(to, 0, ...rows.splice(from, 1));
    this.#preview({ block, id });
  }

  /** Puts `id` just before or after `targetId`, in the same block. */
  place(block, id, targetId, after) {
    const rows = this.rows?.get(block);
    if (!rows || id === targetId) return;
    const from = rows.findIndex((r) => r.id === id);
    if (from < 0) return;
    const [row] = rows.splice(from, 1);
    const at = rows.findIndex((r) => r.id === targetId);
    if (at < 0) { rows.splice(from, 0, row); return; }
    rows.splice(after ? at + 1 : at, 0, row);
    this.#preview({ block, id });
  }

  // Each block as arranged; with keepAbsent, also what the file says of tools not in the page.
  #arrangement({ keepAbsent = false } = {}) {
    const tools = {};
    const blocks = new Set([...this.rows.keys(), ...(keepAbsent ? Object.keys(this.saved) : [])]);
    for (const block of blocks) {
      const rows = this.rows.get(block) || [];
      const listed = new Set(rows.map((r) => r.id));
      const absent = keepAbsent ? Object.fromEntries(Object.entries(this.saved[block] || {}).filter(([id]) => !listed.has(id))) : {};
      const arranged = { ...absent, ...ToolLayout.blockArrangement(rows) };
      if (Object.keys(arranged).length) tools[block] = arranged;
    }
    return tools;
  }

  #preview(focus = null) {
    new ToolLayout(this.#arrangement()).apply(this.document);
    if (focus) this.#handleOf(focus.block, focus.id)?.focus();
  }

  // ---- the page while customizing ---------------------------------------------------------------

  #decorate() {
    for (const slot of this.document.querySelectorAll("[data-slot]")) {
      const block = slot.dataset.slot;
      const label = this.document.createElement("span");
      label.className = "customize-block-label";
      label.dataset.customizeUi = "";
      label.dataset.slotOrder = "-1"; // first in its block, whatever the arrangement
      label.textContent = SlotInfo[block]?.label || block;
      slot.prepend(label);
      const seen = new Set();
      for (const element of slot.children) {
        const id = element.dataset.slotItem;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        element.dataset.customizeHandle = "";
        element.dataset.customizeBlock = block;
        element.setAttribute("draggable", "true");
        if (element.tabIndex < 0) { element.dataset.customizeTabindex = element.getAttribute("tabindex") ?? ""; element.tabIndex = 0; }
        element.setAttribute("aria-description", "Customizing: drag or use the arrow keys to move; Space to hide or show");
      }
    }
  }

  #undecorate() {
    this.document.querySelectorAll("[data-customize-ui]").forEach((element) => element.remove());
    for (const element of this.document.querySelectorAll("[data-customize-handle]")) {
      delete element.dataset.customizeHandle;
      delete element.dataset.customizeBlock;
      element.removeAttribute("draggable");
      element.removeAttribute("aria-description");
      if ("customizeTabindex" in element.dataset) {
        const was = element.dataset.customizeTabindex;
        if (was === "") element.removeAttribute("tabindex"); else element.setAttribute("tabindex", was);
        delete element.dataset.customizeTabindex;
      }
    }
  }

  #showBar() {
    const bar = this.document.createElement("div");
    bar.className = "customize-bar";
    bar.dataset.customizeUi = "";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Customize the Workbench");
    bar.innerHTML = `<span class="customize-bar-text"><strong>Customizing the Workbench's tools</strong>, for every project: drag a tool to move it within its block, click it to hide or show it.</span>
      <button type="button" class="customize-save">Save</button>
      <button type="button" class="customize-cancel">Cancel</button>
      <span class="customize-status" role="status"></span>`;
    bar.querySelector(".customize-save").addEventListener("click", () => this.save());
    bar.querySelector(".customize-cancel").addEventListener("click", () => this.cancel());
    this.document.body.appendChild(bar);
    this.bar = bar;
  }

  #status(text) {
    const status = this.bar?.querySelector(".customize-status");
    if (status) status.textContent = text;
  }

  #end() {
    this.#unlisten();
    this.#undecorate();
    this.bar = null;
    this.rows = null;
    this.dragged = null;
    delete this.document.body.dataset.customizing;
    this.pageMode?.leave(CUSTOMIZE_MODE);
  }

  // ---- input -----------------------------------------------------------------------------------

  #listen() {
    const on = (type, handler) => {
      this.document.addEventListener(type, handler, true);
      this.listeners.push([type, handler]);
    };
    // No click reaches a tool while customizing: it hides or shows it instead.
    on("click", (event) => {
      const handle = this.#toolAt(event.target);
      if (!handle) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (handle.dataset.customizeHandle !== undefined) this.toggle(handle.dataset.customizeBlock, handle.dataset.slotItem);
    });
    on("keydown", (event) => {
      if (event.key === "Escape") { event.preventDefault(); this.cancel(); return; }
      const handle = event.target instanceof Element ? event.target.closest("[data-customize-handle]") : null;
      if (!handle) return;
      const { customizeBlock: block, slotItem: id } = handle.dataset;
      const moves = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
      if (event.key in moves) { event.preventDefault(); event.stopImmediatePropagation(); this.step(block, id, moves[event.key]); }
      else if (event.key === " " || event.key === "Enter") { event.preventDefault(); event.stopImmediatePropagation(); this.toggle(block, id); }
    });
    on("dragstart", (event) => {
      const handle = event.target instanceof Element ? event.target.closest("[data-customize-handle]") : null;
      if (!handle) return;
      this.dragged = { block: handle.dataset.customizeBlock, id: handle.dataset.slotItem };
      event.dataTransfer?.setData("text/plain", this.dragged.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    });
    on("dragover", (event) => {
      if (this.#dropTarget(event)) event.preventDefault();
    });
    on("drop", (event) => {
      const target = this.#dropTarget(event);
      if (!target) return;
      event.preventDefault();
      const rect = target.getBoundingClientRect();
      const after = VERTICAL_BLOCKS.has(this.dragged.block)
        ? event.clientY > rect.top + rect.height / 2
        : event.clientX > rect.left + rect.width / 2;
      this.place(this.dragged.block, this.dragged.id, target.dataset.slotItem, after);
      this.dragged = null;
    });
    on("dragend", () => { this.dragged = null; });
  }

  #unlisten() {
    for (const [type, handler] of this.listeners) this.document.removeEventListener(type, handler, true);
    this.listeners = [];
  }

  // The tool an event is on, if any: its element inside a block (the bar and the rest pass).
  #toolAt(target) {
    if (!(target instanceof Element)) return null;
    const element = target.closest("[data-slot-item]");
    if (!element?.parentElement?.closest("[data-slot]")) return null;
    return this.#handleOf(element.parentElement.closest("[data-slot]").dataset.slot, element.dataset.slotItem) || element;
  }

  // A tool of the dragged one's block, other than it: where it may be dropped.
  #dropTarget(event) {
    if (!this.dragged || !(event.target instanceof Element)) return null;
    const handle = event.target.closest("[data-customize-handle]");
    if (!handle || handle.dataset.customizeBlock !== this.dragged.block || handle.dataset.slotItem === this.dragged.id) return null;
    return handle;
  }

  #handleOf(block, id) {
    return this.document.querySelector(`[data-customize-handle][data-customize-block="${CSS.escape(block)}"][data-slot-item="${CSS.escape(id)}"]`);
  }

  async #readSettings() {
    try {
      const state = await getJson(API);
      this.canSave = Boolean(state?.canSave);
      this.saved = state?.display?.tools || {};
    } catch {
      this.canSave = false;
    }
  }

  static #message(error) {
    const text = String(error?.message || error);
    try { return JSON.parse(text).error || text; } catch { return text; }
  }
}
