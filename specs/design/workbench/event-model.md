# The event model

What happened in the Workbench, published by the core and its components and heard by anyone.
Built in tools 0.4.39; `follow` and `prose` in 0.4.40. Requirements:
[Workbench extensibility](../../requirements/workbench/extensibility.md) E4–E7.

## The rules

1. An event says what happened, in the past tense. To ask for something, run a command ([Page blocks](page-blocks.md#commands)). The one exception, `OpenEmbeddedPage`, becomes a command when the running app moves into its own folder.
2. Each event has one publisher; anyone may subscribe.
3. It is published after the change: the page and the core's services already show it.
4. Handlers run at once, in subscription order; a failing one is reported and the rest still run.
5. The payload is a plain object; handlers do not change it.
6. State lives in a core service, not only in events. A component that starts late reads the service once, then listens.
7. No event is declared that nobody publishes. Every event names its publisher and payload in the catalog. A test checks both.

The bus is `extensions.events` (`core/extensions/EventBus.js`); the catalog is
`core/extensions/WorkbenchEvent.js`.

## The catalog

| Event | When | Payload | Publisher |
|---|---|---|---|
| `DocumentSelected` | a page is asked for (a tree click, a link, Back), before it loads | `{ path }` | the shell (`app.js`), from the router |
| `DocumentChanged` | the open document changed: another one, a new version, or none | `{ document, previous }`, each a `DocumentInfo` or null | `CurrentDocument` |
| `DetailsShown` | the Details panel was drawn for the current page | `{}` | `file-details.js` |
| `ViewShown` | a view took the main panel | `{ view }` | the view |
| `PageShown` | the page whose per-page panels are drawn changed | `{ pagePath }` | annotations |
| `FilesChanged` | files changed on disk | `{ paths }` | the shell, from the live reload |
| `RefreshSettled` | a live refresh finished redrawing the view | `{}` | the shell |
| `PageModeChanged` | a page mode went on or off | `{ mode, on }` | `PageMode` |
| `PageWorkStarted` | work on the page started | `{ by }` | `PageMode`, or the component |
| `EmbeddedPageChanged` | the embedded page changed, or was left | `{ pagePath }` or `{ pagePath: null }` | `CurrentPage` |
| `EmbeddedPositions` | the embedded page reported where its annotated elements are | `{ positions }` | the running app |
| `EmbeddedAnnotateRequested` | the user picked an element in the embedded page to annotate | `{ pagePath, target }` | the running app |
| `OpenEmbeddedPage` | a request: show this embedded page | `{ pagePath }` | annotations |
| `AnnotationsChanged` | the annotations were fetched, added, edited or removed | `{}` | annotations |

## Live refresh: which view redraws

When files change on disk, the shell rebuilds the tree, then asks the view on screen whether to redraw it:
`canReload(paths)`, with the files changed since the last refresh (`null` when they aren't known: the OS reported a
change without its files, or **Refresh** was clicked). A view says no while redrawing would lose work (an edit, a form
with unsaved changes), and a view that shows only certain files says no when none of them changed.

- **Settings** redraws only when the project's `workbench.json`, `navigation.yaml` or `mde.json` changed, and never
  over unsaved changes (decided 2026-12-09, after it redrew on every save in the project: a regression of the
  unsaved-changes fix).
- **A document** redraws on any change, except while it is being edited.

## The open document

`core/CurrentDocument.js` is the one service that knows which document the main panel shows.

- `show(info)`: the document viewer calls it once the document is on the screen. It announces `DocumentChanged` when `info` is another document or a new version (`DocumentInfo.sameAs`: same path and version); the same version again announces nothing.
- `clear()`: the main panel shows no document: a view, Home, a page that could not be opened. Announced once.
- `follow(handler)`: runs `handler(document)` now, for the document already open (null for none), then after every change. **The one way a conditional tool follows the open document.**
- `document`: the open document, or null.

For one navigation, in order: `DocumentSelected { path }`, then `DocumentChanged`. The shell
clears the document when the address asked for is no document (Home, a view). Saving a file in
the editor announces its new version (`DocumentInfo.with({ version, prose })`).

`core/DocumentInfo.js`, frozen; what a component may know of the open document:

| Field | What | From |
|---|---|---|
| `path` | the file's path in the project | the server's answer |
| `title` | the title shown | the server's answer |
| `type` | the Method's artifact type (`entity`, `use-case`), or null | the server's `artifactType` |
| `name` | the artifact's name (`Order`), or null | the server's `artifactName` |
| `editable` | whether the core's editor can edit it (markdown) | the server's `mode` |
| `version` | the file's version as read; a changed file is a new version | the server's answer |
| `prose` | whether the page shows paragraphs, list items or cells | the core, once rendered (`DocumentInfo.hasProse`) |

A component decides from these fields only; it never reads the page or the server's answer.

## Conditional tools

Every conditional tool follows one pattern:

1. insert the tool into its block, hidden ([Page blocks](page-blocks.md));
2. `currentDocument.follow(info => …)`: show it when it applies, hide it otherwise.

| Tool | Shown when | Where |
|---|---|---|
| Live | `info.type === "entity"` and a name | `families/entity-data/EntityDataTools.js` |
| Suggest | `info.prose`; while suggesting it stays (as Done) | `families/annotations/annotations.js` |
| Edit | `info.editable`, and not while editing | `views/doc-viewer.js` |
| Contents | enough headings (the viewer decides); gone, with its panel, when there is no document | `views/doc-viewer.js` |

The customizer may hide any of them for the whole Workbench; hidden wins over shown ([Customizer](customizer.md)).
