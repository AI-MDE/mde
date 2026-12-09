// The Workbench's event model: what happened, published on the EventBus (extensions.events) and
// heard by whoever subscribes. Components never call each other; they hear these, and ask for
// things with commands (core/Commands.js).
//
// The rules:
//   - An event says what happened, in the past tense; a request is a command, not an event. (The one
//     exception, OpenEmbeddedPage, is a request to whichever view embeds pages; it becomes a command
//     when the running app moves into its own folder.)
//   - Each event has one publisher, named below; anyone may subscribe.
//   - It is published after the change: the page, the DOM and the core's services already show it.
//   - Handlers run at once, in subscription order; a failing one is reported and the rest still run.
//   - The payload is a plain object, as written below; handlers do not change it.
//   - State is kept in a core service, not only in events: a component that starts late reads the
//     service (CurrentDocument.document, CurrentPage.pagePath(), PageMode.isOn()) once, then listens.
export const WorkbenchEvent = Object.freeze({
  // The open document (core/CurrentDocument.js) ---------------------------------------------------
  /** A page was asked for (a tree click, a link, Back), before it loads. app.js, from the router. { path } */
  DocumentSelected: "document-selected",
  /** The open document changed: another document, a new version of it, or none (a view, Home, a
   *  page that failed). CurrentDocument. { document: DocumentInfo | null, previous: DocumentInfo | null } */
  DocumentChanged: "document-changed",
  /** The Details panel was drawn for the current page. file-details.js. {} */
  DetailsShown: "details-shown",

  // Views and pages ---------------------------------------------------------------------------------
  /** A view took the main panel ("annotations", "app"): an embedding view that is not it hides. Its view. { view } */
  ViewShown: "view-shown",
  /** The page whose per-page panels are drawn changed. Annotations, as it draws them. { pagePath } */
  PageShown: "page-shown",

  // The project's files -----------------------------------------------------------------------------
  /** Files changed on disk (the live reload). app.js. { paths } */
  FilesChanged: "files-changed",
  /** A live refresh finished redrawing the current view. app.js. {} */
  RefreshSettled: "refresh-settled",

  // Working on the page (core/PageMode.js) ------------------------------------------------------------
  /** A page mode went on or off. PageMode. { mode, on } */
  PageModeChanged: "page-mode-changed",
  /** Someone started working on the open page: a mode went on, or a component started an edit. PageMode, or the component. { by } */
  PageWorkStarted: "page-work-started",

  // An embedded page: a view showing another application inside the Workbench (the running app's
  // iframe). core/CurrentPage.js holds it. -----------------------------------------------------------
  /** The embedded page changed, or was left. CurrentPage. { pagePath } ("app:/employees"), or { pagePath: null } */
  EmbeddedPageChanged: "embedded-page-changed",
  /** The embedded page reported where its annotated elements are. The running app. { positions } */
  EmbeddedPositions: "embedded-positions",
  /** The user picked an element in the embedded page to annotate. The running app. { pagePath, target } */
  EmbeddedAnnotateRequested: "embedded-annotate-requested",
  /** A request: show this embedded page (see the rules). Annotations. { pagePath } ("app:/employees") */
  OpenEmbeddedPage: "open-embedded-page",

  // Components' own -------------------------------------------------------------------------------------
  /** The annotations changed (fetched, added, edited, removed). Annotations. {} */
  AnnotationsChanged: "annotations-changed",
});
