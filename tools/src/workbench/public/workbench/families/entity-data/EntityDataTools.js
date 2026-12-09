// The entity-data family's tools in the main Workbench: [⚡ Live ↗] in the document tools, shown
// while the open document is an entity, opening that entity's data in the Entity Data window.
//
// The pattern every conditional tool follows (the event model, core/extensions/WorkbenchEvent.js):
//   1. insert the tool into its block, hidden (a slot contribution);
//   2. follow the open document (CurrentDocument.follow: once for the document already open, then
//      on every DocumentChanged): show the tool when it applies, hide it otherwise.
// The core never shows, hides or names it.
import { PageSlots } from "../../core/ui/PageSlots.js";
import { Slot } from "../../core/ui/Slot.js";

const FAMILY = "entity-data";
// Its place in the document tools: first, before annotations' tools (10) and the core's (100+).
const LIVE_ORDER = 5;

export class EntityDataTools {
  static STYLESHEET = "/families/entity-data/entity-data.css";

  static LIVE = `<button id="docLiveBtn" type="button" class="doc-toolbar-icon-btn" title="Open this entity's data in the Entity Data window" hidden>⚡ Live ↗</button>`;

  /**
   * @param {import("../../core/extensions/ClientExtensions.js").ClientExtensions} extensions
   * @param {import("../../core/CurrentDocument.js").CurrentDocument} currentDocument
   */
  constructor(extensions, currentDocument) {
    this.extensions = extensions;
    this.currentDocument = currentDocument;
    /** @type {HTMLElement | null} */
    this.button = null;
    /** The entity the button opens, or null. */
    this.entity = null;
  }

  /** Inserts Live into the document tools, and follows the open document. */
  register() {
    this.extensions.styles.register(FAMILY, EntityDataTools.STYLESHEET);
    this.extensions.slots.register(FAMILY, { id: "entity-data-live", label: "Live (entity data)", slot: Slot.DocumentTools, order: LIVE_ORDER, render: () => this.#render() });
  }

  #render() {
    [this.button] = PageSlots.elementsFrom(document, EntityDataTools.LIVE);
    this.button.addEventListener("click", () => { if (this.entity) EntityDataTools.#openWindow(this.entity); });
    this.currentDocument.follow((info) => this.#follow(info));
    return this.button;
  }

  /** Live applies to an entity's document only. */
  #follow(info) {
    this.entity = info?.type === "entity" && info.name ? info.name : null;
    if (this.button) this.button.hidden = !this.entity;
  }

  // An entity's data opens in its own window (entity-data.html, the project's entities on its
  // left), named so every Live click reuses that one window; the spec stays open here.
  static #openWindow(entity) {
    const url = new URL("/entity-data.html", window.location.origin);
    const folder = document.body.dataset.projectRoot || "";
    if (folder) url.searchParams.set("folder", folder);
    url.searchParams.set("entity", entity);
    const win = window.open(url.toString(), "mde-entity-data");
    win?.focus();
  }
}
