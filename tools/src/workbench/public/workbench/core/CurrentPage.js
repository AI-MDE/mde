// The page the user is on, as every component names it: the document's project path, or, while
// a view embeds another application's page (the running app's iframe), that page
// ("app:/employees"). Annotations, review and the Details panel all ask this one service, instead
// of asking each other (specs/architecture/workbench.md).
import { WorkbenchEvent } from "./extensions/WorkbenchEvent.js";

export class CurrentPage {
  /**
   * @param {import("./extensions/EventBus.js").EventBus} events where EmbeddedPageChanged is published
   * @param {() => string} navigationPath the shell's current path, normalized ("app", "specs/x.md")
   */
  constructor(events, navigationPath) {
    this.events = events;
    this.navigationPath = navigationPath;
    /** @type {{ view: string, pagePath: string } | null} */
    this.embedded = null;
  }

  /** The current page's path: the embedded page while its view is the one showing, else the document's. */
  pagePath() {
    const navigation = this.navigationPath() || "";
    if (this.embedded && this.embedded.view === navigation) return this.embedded.pagePath;
    return navigation;
  }

  /**
   * A view (`view`, its navigation path, such as "app") now shows the embedded page `pagePath`.
   * Announced (EmbeddedPageChanged) unless `announce` is false: a page reporting its positions
   * names its route too, and must not redraw on each report.
   */
  setEmbedded(view, pagePath, { announce = true } = {}) {
    this.embedded = { view, pagePath };
    if (announce) this.events.emit(WorkbenchEvent.EmbeddedPageChanged, { pagePath });
  }

  /** The embedding view was left: the current page is the document again. */
  clearEmbedded() {
    if (!this.embedded) return;
    this.embedded = null;
    this.events.emit(WorkbenchEvent.EmbeddedPageChanged, { pagePath: null });
  }
}
