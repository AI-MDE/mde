// The page's modes: a component working on the open page (annotating it, suggesting edits to it)
// says so here, instead of the core reading that component's classes. While any mode is on, the
// core leaves clicks on the page to it (page-stack.js does not open links beside the page), and
// the page's tab is kept (doc-tabs.js).
//
// Each mode is a name a component chooses ("annotate", "suggest"). Entering one publishes
// PageModeChanged and PageWorkStarted; leaving one publishes PageModeChanged.
import { WorkbenchEvent } from "./extensions/WorkbenchEvent.js";

export class PageMode {
  /** @param {import("./extensions/EventBus.js").EventBus} events */
  constructor(events) {
    this.events = events;
    /** @type {Set<string>} */
    this.modes = new Set();
  }

  enter(mode) {
    if (this.modes.has(mode)) return;
    this.modes.add(mode);
    this.events.emit(WorkbenchEvent.PageModeChanged, { mode, on: true });
    this.events.emit(WorkbenchEvent.PageWorkStarted, { by: mode });
  }

  leave(mode) {
    if (!this.modes.delete(mode)) return;
    this.events.emit(WorkbenchEvent.PageModeChanged, { mode, on: false });
  }

  /** Whether `mode` is on; with no mode named, whether any is. */
  isOn(mode) { return mode ? this.modes.has(mode) : this.modes.size > 0; }
}
