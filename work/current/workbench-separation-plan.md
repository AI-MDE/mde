# Workbench: separation of concerns

The first task after the [Workbench review](workbench-review.md), decided by the user on 2026-12-08: isolate the Workbench's components, so that no family is wired into another or into the core. Written by Claude Opus 5.5. A plan only; nothing has changed yet.

## Status, 2026-12-09 (tools 0.4.75)

- **Done:** the security fix before step 1 (0.4.34); step 1, the core's extension points (0.4.35); step 2, annotations
  as the pilot (0.4.36–0.4.38). Beside the plan: the event model (0.4.39) and the customizer (0.4.41–0.4.44), which
  the later steps use.
- **Paused since 0.4.46:** the work turned to framework first and the MDE runtime. Steps 3–6 are not begun.
- **Measures now:** 60 placeholders in `app.js` (70 before step 1); `style.css` 6,162 lines (6,651); two family
  folders, `annotations` (server and client) and `entity-data` (client).
- **Added since, to move in step 4:** the running app's App view (`views/app-run-view.js`, `views/app-meta-view.js`,
  `routes/app-meta.ts`, `services/AppMetaService.ts`, 0.4.60–0.4.75) belongs to the running-app family but sits in
  the shared folders, listed in `services/plugins.js`. The CodeMirror editor (0.4.74) is core.

## Where it stands (2026-12-08)

| | Isolated today | Still entangled |
|---|---|---|
| **Declared families** | `families.json` names each module's family; a switch turns a family off on both sides; `plugin-boundary.test.js` checks the import rules | Families are lists of files scattered across `components/`, `views/`, `services/` and `routes/`, organized by kind of file, not by family |
| **Server** | Each family with routes has a `FamilyServerPlugin` class (`server/family-plugins/`) | `FileService` (core) renders MDE documents; the core context carries plugin and Method paths; `dispatch.ts` composes every service in one function |
| **Client** | `ViewRegistry` lets a family register views; `ViewHost` mounts them | `app.js` holds about 71 placeholder functions that plugins overwrite by name, in a load order kept by hand (`services/plugins.js`) |
| **Styles** | Two themes in their own files | One `style.css` of 6,651 lines for every family |
| **Tests** | Per-area test files | Organized by file kind, not by family |

## The target

**Each family is one folder that holds everything it is.** It uses the core only through declared services and extension points, and no other family at all.

**The components** (named by the user, 2026-12-08), each a family of its own, fully separate:

| Component | Class | Was |
|---|---|---|
| Annotations | plugin | `annotations` |
| Running app | method plugin | `running-app` |
| Review | plugin | `review` |
| AI Assist | plugin | `ai-assist` |
| Entity data | method plugin | `entity-data` |
| Custom views | method plugin | `engineering-views`, renamed: the dashboard, page specs, roles and notes, the system tab |
| Method documents | method plugin | new: the MDE rendering moved out of `FileService` |

The server's TypeScript root is `src/workbench/src/` and the client is served from `public/workbench/`, so each component has a server folder and a client folder:

```text
src/workbench/src/
  core/server/               the kernel: Router, middleware, RequestGuard, ProjectBundle, the
                             extension registries, DocumentService, NavigationService, search
  families/<component>/      family.json, its server plugin class, its routes and services, test/
src/workbench/public/workbench/
  core/                      the Shell: Tree, DocumentViewer, Router, Selection, Events,
                             ViewRegistry, the client extension registries, core.css
  families/<component>/      its client plugin class, views, components, <component>.css
```

**How the code is written** (the user, 2026-12-08): TypeScript on the server wherever possible, with classes. A module exports classes, interfaces, types and `as const` enumerations, never free functions. Existing exported helpers (`http.ts`'s `send` and `body`, `safe-path.ts`'s `resolveWithin`, and the like) become methods of a class as their area is moved. `src/ai.js` becomes TypeScript classes with the AI Assist component.

**The rules:**
1. **The core never imports a family,** and never names a Method concept: no entity, use case, Goal, Evidence or Feature.
2. **A family imports only from `core/`'s public entry points,** never from another family.
3. **A family's server part receives only the core services it declares** in `family.json`, not the whole context.
4. **The core calls a family only through an extension point.** A switched-off family contributes nothing, and nothing in the core is a stub waiting for it.
5. **Each family has its own stylesheet and its own tests.** Switching it off removes its CSS too.
6. **The boundary test enforces 1–5 by folder:** imports, the core's vocabulary, and no file outside a family folder belonging to a family.

## The extension points

Declared by the core as classes, each a registry that families add to:

| Side | Extension point | Replaces |
|---|---|---|
| Server | **Routes**: a family's router, mounted under its own path prefix | Today's `FamilyServerPlugin.handle`, kept, but registered rather than listed by hand |
| Server | **Document enhancers**: given a file and its rendered HTML, add to it (workstatus, the Goal, the Evidence) | The Method code inside `FileService.getFile` |
| Server | **Save validators**: refuse an invalid save of a file a family owns | Entity and use-case validation inside `putFile` |
| Server | **Path resolvers**: map a family's own addresses (`entity:Order`) to files | The pseudo-paths in `FileService` |
| Server | **Context providers**: a family's own paths and settings | The plugin keys in the core context |
| Client | **Views**: as today's `ViewRegistry` | Already built |
| Client | **Tree decorations**: badges, icons, status on a tree node | `updateTreeReviewIcons`, `impactStatusForPath` and similar placeholders |
| Client | **Slots**: a component's own chrome (buttons, counts, Details sections) in named places of the page | Chrome hard-wired in `index.html` with `data-family` |
| Client | **Styles**: a component's own stylesheet, linked when it is on | Its rules in the shared `style.css` |
| Client | **Commands**: what a component can do, run by id by anyone | One component calling another's exported function |
| Client | **Events**: what happened, published and heard | Plugins reaching into the shell's state by reference |
| Client | **Page mode**: a component working on the open page (annotating, suggesting) | The core reading a component's body classes |
| Client | **Startup**: a component's own setup, once its chrome is in the page | `app.js` calling each component's `init` by name |

### How a component reaches the page and the others (built in 0.4.38)

A component never imports another, and the core never names a component. It has four ways out:

1. **Its chrome goes into a named block.** The Workbench defines named blocks, the places where tools and panels go (`core/ui/Slot.js`, declared once in `index.html`): `document-tools` (every tool for the open document), `tree-tools` (above the tree filter), `details-sections` (sections about the page in the Details tab). The core's own tools are written inside their block, each at a position (`data-slot-order`); a component inserts its icon at its own position by registering `{ id, slot, order, render() }`. At startup the core (`core/ui/PageSlots.js`) inserts what `render` returns, tagged `data-family="<id>"`. In the document tools: Live 5, Annotate and Suggest 10, Edit 100, Contents 110, Stacked pages 120. A block is `display: contents`, so the tools sit in the toolbar's row as if written there. A component's markup lives in its own folder (`families/annotations/AnnotationsChrome.js`). More slots are added as components move (the header, the right panel's tabs, the left panel's activity list).
2. **Its styles are its own stylesheet** (`families/<id>/<id>.css`), registered and linked by the core. Off means not loaded.
3. **What it can do is a command** (`core/Commands.js`), registered under an id (`annotations.open-view`, `annotations.set-mode`). Anyone runs it by that id; one component answers; a command of a component that is off answers `undefined`. A command asks for something; an event says what happened.
4. **What happened is an event** (`WorkbenchEvent`, the EventBus): the page shown, the Details drawn, the annotations changed, a page mode on or off, work started on the page.

### The event model (built in 0.4.39)

Many tools are conditional: Live only on an entity, Suggest only on prose, Edit only on a markdown file. A plugin learns what is open from events, never by reading the page or the core's state:

| Event | When | Payload | Published by |
|---|---|---|---|
| `DocumentSelected` | a page is asked for (a tree click, a link, Back), before it loads | `{ path }` | the shell, from the router |
| `DocumentChanged` | the open document changed: another one, a new version, or none (a view, Home, a page that failed) | `{ document, previous }`, each a `DocumentInfo` or null | `CurrentDocument` |
| `FilesChanged` | files changed on disk | `{ paths }` | the shell, from the live reload |
| `RefreshSettled`, `DetailsShown`, `ViewShown`, `PageShown` | the view and its panels were redrawn | as `WorkbenchEvent.js` writes | the shell, the Details panel, a view |
| `PageModeChanged`, `PageWorkStarted` | work on the page started or stopped | `{ mode, on }`, `{ by }` | `PageMode` |

`DocumentInfo` is what a plugin may know of the document: `path`, `title`, `type` (the artifact type, such as `entity`), `name`, `editable`, `version`, `prose` (whether the page shows paragraphs, list items or cells; added in 0.4.40). The core works these out when it shows the page, so no plugin reads the page itself. The full catalog, with the publisher and payload of each event, is `core/extensions/WorkbenchEvent.js`.

The rules:
- An event says what happened, in the past tense; to ask for something, run a command.
- Each event has one publisher; anyone subscribes.
- It is published after the change: the page and the core's services already show it.
- Handlers run at once, in order; a failing one is reported and the rest still run.
- **State lives in a core service, not only in events.** A plugin that starts late reads `CurrentDocument.document` once, then listens: `CurrentDocument.follow(handler)` does both (0.4.40).
- No event is declared that nobody publishes (the test checks).

A conditional tool follows one pattern:
1. insert the tool into its block, hidden;
2. `currentDocument.follow(info => …)`: show it when it applies to the document, hide it otherwise. The handler runs once for the document already open, then on every `DocumentChanged`.

Every conditional tool in the document tools follows it (0.4.40): Live (entity data, on an entity), Suggest (annotations, on prose), and the core's own Edit (on an editable file) and Contents (gone without a document). Before, Edit and Contents stayed on the toolbar after leaving a file for a view, and Edit opened the previous file's text over it. Saving a file announces its new version.

Three core services hold the shared state that components used to read from each other: **`CurrentDocument`** (the open document, above), **`CurrentPage`** (the page the user is on, including an embedded app page) and **`PageMode`** (whether a component is working on the page: while one is, page links do not open beside the page, and the page's tab is kept).

### The Workbench customizer (first release built in 0.4.41)

A tool to change how the Workbench looks and behaves. Decided with the user on 2026-12-08:
- **Scope: the whole Workbench.** One customization for everyone it serves, in `workbench.config.json`; no project or per-user layers.
- **How: both a page and an in-place mode, on one model.** The Settings page first (the Tools tab), then a Customize mode on the live page (drag tools within a block, hide them, Save) writing the same `tools` key.
- **First release: the tools in the blocks.** Layout (panels, the right panel's tabs, widths), behaviour (defaults such as stacked pages, theme) and named profiles are later releases.

The model: every tool in a block has an id and a label (the core's in `index.html`: `data-slot-item`, `data-slot-label`; a component's in its slot contribution: `id`, `label`) and its own position. `"tools": { "<block>": { "<tool id>": { "hidden": true, "order": 5 } } }` keeps only what differs. The server checks the shape (`src/server/tool-layout.ts`); the client applies it (`core/ui/ToolLayout.js`: `PageSlots.mount()` once the tools are in, `NavPreferences` on load and on save). A hidden tool carries `data-slot-hidden`, hidden with `!important`, so a tool that shows itself (Live, Edit) stays hidden. A tool whose family is off keeps its arrangement in the file.

Next for the customizer: the in-place Customize mode; then layout and behaviour, absorbing the scattered `localStorage` keys and `/api/ui-modes` flags.

## Steps

Each step ends with the tests passing and a released tools version. Each is small enough to review on its own.

| # | Step | Done when |
|---|---|---|
| 1 | *(done, 0.4.35)* **The kernel's extension registries,** on both sides, with their tests. Nothing moves yet | The registries exist; the core uses them for one existing case (views already do) |
| 2 | **Pilot: annotations** (done: 2a server 0.4.36, 2b decoupling 0.4.37, 2c chrome, styles and files 0.4.38) moves into `families/annotations/`: its server plugin, client module, CSS and tests. It uses only extension points and events | `app.js` has no annotation placeholder; switching the family off removes its CSS; the boundary test checks the folder |
| 3 | *(next)* **`FileService` split:** a core `DocumentService` (read, write, render any file) and a new `method-documents` family registering enhancers, validators and path resolvers | No Method word in `core/`; the core context is a declared interface with core keys only |
| 4 | **Review, then AI Assist, then running app, custom views and entity data,** one component per step, as in step 2 | Each removes its placeholders from `app.js` and its rules from `style.css` |
| 5 | **The server kernel:** a `Router` with middleware replaces the if-chains in `main.ts` and `dispatch.ts`; a `ProjectBundle` class composes a project's services | `main.ts` and `dispatch.ts` hold no route list |
| 6 | **The shell:** what is left in `app.js` and `style.css` is the core's, split into its classes | `app.js` has no placeholders; `style.css` is `core.css` |

**What this measures:**
- the placeholders left in `app.js`, from about 71 to 0;
- the lines of `style.css` moved into families;
- the size of `core/` against the families;
- the boundary test's checks.

Each family's size also shows, for the first time, what each feature costs. That is the basis for deciding which families to keep (see the review's question about size).

## Before step 1: the urgent security fix

Separation is the first task. One part of the review's security fix is still worth doing first, because the Workbench is in use while this work proceeds, and each step touches the code it lives in:

- listen on `127.0.0.1` by default;
- refuse `/ai/ask-stream` from another origin.

**Done in tools 0.4.34:** `RequestGuard` refuses unknown hosts and cross-site requests on every request, the default host is `127.0.0.1`, and saves under dot-folders are refused. The token and the rest of S1–S4 then go into the new server kernel's middleware in step 5, where they belong.
