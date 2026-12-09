// The client's extension points: where components plug into the shell
// (specs/architecture/workbench.md). The shell calls these; it never names a component.
// Views have their own registry (services/view-registry.js).
//
// How a component reaches the page and the other components:
//   slots      its own chrome in the page: buttons, counts, Details sections (../ui/Slot.js)
//   styles     its own stylesheet, linked when the page is set up
//   commands   what it can do, run by id by anyone (../Commands.js)
//   events     what happened, published and heard (EventBus, WorkbenchEvent.js)
//   startup    its own setup, once its chrome is in the page
// Components never import each other; they talk through commands and events only.
//
// Contributions, as plain objects:
//   tree decoration  { decorate(path, node) }       adds a badge, icon or status to a tree node's element
//   slot item        { id, label, slot, order?, render() }
//                                                    render returns an element, or several, for `slot`
//                                                    (Slot.js); PageSlots.js adds them, lower order first;
//                                                    id and label name the tool for the customizer
//                                                    (specs/design/workbench/page-blocks.md)
//   style            "/families/<id>/<file>.css"    a stylesheet URL
//   startup          { id, start() }                 run once, in order, when the shell has loaded
//                                                    (app.js awaits each); a failure is reported
import { ExtensionPoint } from "./ExtensionPoint.js";
import { EventBus } from "./EventBus.js";
import { Commands } from "../Commands.js";

export class ClientExtensions {
  constructor() {
    this.treeDecorations = new ExtensionPoint("tree decorations");
    this.slots = new ExtensionPoint("slots");
    this.styles = new ExtensionPoint("styles");
    this.startup = new ExtensionPoint("startup");
    this.commands = new Commands();
    this.events = new EventBus();
  }

  /** Lets each tree decoration add to `node`, the element showing `path`. */
  decorateTreeNode(path, node) {
    for (const decoration of this.treeDecorations.contributions()) {
      try { decoration.decorate(path, node); } catch (error) { console.error("[workbench] a tree decoration failed:", error); }
    }
  }

  /** Runs each startup contribution once, in order; a failing one is reported and the rest still run. */
  async runStartup() {
    for (const task of this.startup.contributions()) {
      try { await task.start(); } catch (error) { console.error(`[workbench] startup of ${task.id} failed:`, error); }
    }
  }

}
