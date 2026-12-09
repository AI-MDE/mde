// The open document: the one service that knows which document the main panel shows, and announces
// every change of it (WorkbenchEvent.DocumentChanged). A component whose tools depend on the
// document (shown on an entity, on prose, on an editable file) calls follow(): its handler runs
// once for the document already open, then on every change.
//
// Published, in order, for one navigation:
//   DocumentSelected { path }                 a page was asked for (app.js, from the router)
//   DocumentChanged  { document, previous }   it is on the screen (doc-viewer.js calls show), or the
//                                             main panel shows no document: a view, Home, a page
//                                             that could not be opened (clear); document is null
// A document shown again unchanged (a live refresh of another file) announces nothing.
import { WorkbenchEvent } from "./extensions/WorkbenchEvent.js";

export class CurrentDocument {
  /** @param {import("./extensions/EventBus.js").EventBus} events */
  constructor(events) {
    this.events = events;
    /** @type {import("./DocumentInfo.js").DocumentInfo | null} */
    this.document = null;
  }

  /** The main panel shows `info`; announced when it is another document, or a new version of it. */
  show(info) {
    if (info.sameAs(this.document)) return;
    this.#change(info);
  }

  /** The main panel shows no document. */
  clear() {
    if (!this.document) return;
    this.#change(null);
  }

  /**
   * Runs `handler(document)` now, for the document already open (null for none), then after every
   * change of it. The one way a component's conditional tool follows the open document.
   * @param {(document: import("./DocumentInfo.js").DocumentInfo | null) => void} handler
   */
  follow(handler) {
    handler(this.document);
    this.events.on(WorkbenchEvent.DocumentChanged, ({ document }) => handler(document));
  }

  #change(document) {
    const previous = this.document;
    this.document = document;
    this.events.emit(WorkbenchEvent.DocumentChanged, { document, previous });
  }
}
