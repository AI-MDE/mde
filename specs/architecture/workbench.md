# Workbench: core and components

Status: agreed with the user, 2026-12-08 (the separation of concerns, decided after the Workbench
review). Being built step by step; progress in `work/current/status.md`.

## Why

Where the Workbench stood when the separation was decided (tools 0.4.33):

| | Isolated | Entangled |
|---|---|---|
| Families | `families.json` names each module's family; a switch turns a family off on both sides; a test checks the imports | families were lists of files scattered across `components/`, `views/`, `services/` and `routes/`, by kind of file |
| Server | each family with routes had a server plugin class | `FileService` (core) rendered MDE documents; the core context carried plugin and Method paths; `dispatch.ts` composed every service in one function |
| Client | `ViewRegistry` let a family register views | `app.js` held about 71 placeholder functions plugins overwrote by name, in a load order kept by hand |
| Styles | two themes in their own files | one `style.css` of 6,651 lines for every family |
| Tests | per-area test files | organized by kind of file, not by family |

## The parts

The Workbench is a **core** plus **components**, each component a plugin family
(`tools/src/workbench/families.json`) that can be switched off, client and server.

| Component | Class | Family id |
|---|---|---|
| Annotations | plugin | `annotations` |
| Running app | method plugin | `running-app` |
| Review | plugin | `review` |
| AI Assist | plugin | `ai-assist` |
| Entity data | method plugin | `entity-data` |
| Custom views | method plugin | `engineering-views`, to be renamed: the dashboard, page specs, roles and notes, the system tab |
| Method documents | method plugin | new: the MDE rendering, moved out of the core's `FileService` |

The core is the everyday Workbench: the tree, the document viewer, the project selector,
navigation, editing, search, settings, and the services and extension points below.

## Where the code is

```text
tools/src/workbench/src/
  core/server/               the kernel: Router, middleware, RequestGuard, ProjectBundle, the
                             extension registries, DocumentService, NavigationService, search
  families/<component>/      family.json, its server plugin class, its routes and services, test/
tools/src/workbench/public/workbench/
  core/                      the shell: services (CurrentDocument, CurrentPage, PageMode, Commands),
                             extension points (core/extensions/), page blocks (core/ui/)
  families/<component>/      its client module, its chrome, <component>.css
```

Annotations (`families/annotations/`) and entity data's tools (`families/entity-data/`) are
there; the other components move one at a time.

## The rules

1. **The core never imports a component,** and never names a Method concept (entity, use case, Goal, Evidence, Feature).
2. **A component imports only from the core's public entry points,** never from another component.
3. **A component's server part receives only the core services it declares,** not the whole context.
4. **The core calls a component only through an extension point.** A component that is off contributes nothing, and nothing in the core is a stub waiting for it.
5. **Each component has its own stylesheet and its own tests.** Off, its CSS is not loaded.
6. **Tests enforce 1–5 by folder** (`plugin-boundary.test.js`, `page-slots.test.js`): imports, the core's vocabulary, every file in exactly one family.

**How the code is written** (the user, 2026-12-08): TypeScript on the server wherever possible,
with classes. A module exports classes, interfaces, types and `as const` enumerations, never free
functions. Existing exported helpers become methods of a class as their area moves.

## The extension points

Declared by the core, each a registry components add to.

| Side | Extension point | What a component gives | State |
|---|---|---|---|
| Server | Routes | its router, under its own path prefix | built (family server plugins) |
| Server | Document enhancers | additions to a file's rendered page | to build (step 3) |
| Server | Save validators | refusal of an invalid save of a file it owns | to build (step 3) |
| Server | Path resolvers | its own addresses (`entity:Order`) mapped to files | to build (step 3) |
| Server | Context providers | its own paths and settings | to build |
| Client | Views | a page of its own in the main panel | built (`ViewRegistry`) |
| Client | Tree decorations | a badge, icon or status on a tree node | built |
| Client | Slots | its chrome in a named block of the page | built: [Page blocks](../../design/workbench/page-blocks.md) |
| Client | Styles | its stylesheet, linked when it is on | built |
| Client | Commands | what it can do, run by id | built |
| Client | Events | what happened, published and heard | built: [Event model](../../design/workbench/event-model.md) |
| Client | Page mode | that it is working on the page | built |
| Client | Startup | its own setup, once its chrome is in the page | built |
| Both | Settings | its settings and the views it can turn off, declared in its `families.json` entry | built: [Settings](../../design/workbench/settings.md) |

## The core's shared state

Three core services hold what components used to read from each other:

| Service | Holds | Announces |
|---|---|---|
| `CurrentDocument` | the open document (`DocumentInfo`), or none | `DocumentChanged` |
| `CurrentPage` | the page the user is on, including a page embedded from the running app | `EmbeddedPageChanged` |
| `PageMode` | whether a component is working on the page, and which mode | `PageModeChanged`, `PageWorkStarted` |

## Customization

The Workbench's own configuration (`workbench.config.json`) is the one place a Workbench is
customized for everyone it serves: each component's declared settings, families on or off, views,
and the tools' arrangement ([Settings](../../design/workbench/settings.md), [Customizer](../../design/workbench/customizer.md)). The left panel is the project's
`navigation.yaml` (`work/current/navigation-model.md`, to move here).

Requirements: [Workbench extensibility](../requirements/workbench/extensibility.md), [Workbench customization](../requirements/workbench/customization.md).
