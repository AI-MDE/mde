# Status: Workbench separation and customization

Updated 2026-12-09. Tools 0.4.46 on branch `workbench-core-plugins`: 0.4.33–0.4.45 committed
(`445610f`), 0.4.46 uncommitted. Tests and build for 0.4.35–0.4.46 are to be run by the user.

## Done

| Version | What | Spec |
|---|---|---|
| 0.4.34 | Security: `RequestGuard` (unknown hosts and cross-site requests refused), `127.0.0.1` by default, no saves under dot-folders | — |
| 0.4.35 | Step 1: the extension registries, client and server | [architecture](../../specs/architecture/workbench.md#the-extension-points) |
| 0.4.36 | Step 2a: annotations' server part in `src/families/annotations/` | [architecture](../../specs/architecture/workbench.md) |
| 0.4.37 | Step 2b: annotations decoupled through `CurrentPage` and events | [event model](../../specs/design/workbench/event-model.md) |
| 0.4.38 | Step 2c: named blocks, component styles, commands, page mode; annotations in `families/annotations/` | [page blocks](../../specs/design/workbench/page-blocks.md) |
| 0.4.39 | The event model: `CurrentDocument`, `DocumentInfo`, the catalog; Live moved to entity data | [event model](../../specs/design/workbench/event-model.md) |
| 0.4.40 | Every conditional tool follows the open document; Edit and Contents no longer stay on a view | [event model](../../specs/design/workbench/event-model.md#conditional-tools) |
| 0.4.41 | Customizer release 1: Settings → Tools, `"tools"` in `workbench.config.json` | [customizer](../../specs/design/workbench/customizer.md) |
| 0.4.42 | MDE's own specs (`specs/`) and this Current Work; code points to the specs | [specs](../../specs/README.md) |
| 0.4.43 | Customizer release 2: Customize mode on the live page | [customizer](../../specs/design/workbench/customizer.md#customize-mode-release-2-built-in-0443) |
| 0.4.44 | Settings by component: each declares its settings and views (`families.json`); Plugins and tools in one tab; header, footer and panel controls are tools | [settings](../../specs/design/workbench/settings.md) |
| 0.4.45 | Mermaid diagrams laid out with ELK (core setting Diagram layout: ELK or Standard); `@mermaid-js/layout-elk` 0.2.3 vendored | [diagrams](../../specs/design/workbench/diagrams.md) |
| 0.4.83 | `@omnibuilder/*` packages, `npx @omnibuilder/mde init` (Method 0.7.13; runtime 0.25.0, pages 0.26.0, auth 0.5.0, help 0.2.0): renamed and prepared for npm, not published. To do by the user: `npm install` in mdex and tools, the tests, `npm pack --dry-run`, then publish in the guide's order | [release guide](../../docs/developer/README.md#the-framework-packages-come-first) |
| 0.4.82 | One Goal per result (Method 0.7.12): a Goal's `result` (requirements, design, prototype, build) decides its Targets and where the work stops; `mde init` starts with a Requirements Goal; a new Design Goal. Tests to run by the user: the tools' `app-scaffold`, `evidence-outline` and `verify` tests | [Goals and Strategy](../../specs/design/method/goals-and-strategy.md) |
| 0.4.81 | The Share component (runtime 0.24.0, UI framework 0.25.0, Method 0.7.11): notes, messages and shares on every page of an application; the Workbench serves the UI framework's anchoring and reads its notes file again before each change. Tests to run by the user: mdex `runtime/test/share.test.js` (JSON; PostgreSQL with `MDE_TEST_DATABASE_URL`), `pages/test/ui/share.test.mjs`, the Workbench's annotations tests | [Share component](../../specs/design/framework/share-component.md) |
| 0.4.78 | An architecture naming its stack chooses it: `mdex-runtime` selects `mde-runtime` in `mde init` and the setup wizard (Method 0.7.6) | [architecture presets](../../method/architecture/README.md) |
| 0.4.77 | `mde prepare`: the runtime environment readied before the build (smoke test, `.env`, persistence, port, dry run); `mde init` leaves `.env` to it (Method 0.7.5) | [prepare](../../specs/design/tools/prepare.md) |
| 0.4.76 | `AGENTS.md`/`CLAUDE.md` from `mde init`: never take control of the user's computer (Method 0.7.4) | [agent instructions](../../specs/architecture/agent-sequence-flow.md) |
| 0.4.75 | The App view's pages built by `@omnibuilder/pages`' `templatePages`, as the application builds them | [running app](../../specs/design/workbench/running-app.md) |
| 0.4.74 | Markdown edited in CodeMirror 6 (vendored; `npm run vendor:codemirror`); Ctrl+S saves | [editor](../../specs/design/workbench/editor.md) |
| 0.4.73 | Changed files (file watching, live refresh) a setting, off by default | [settings](../../specs/design/workbench/settings.md) |
| 0.4.72 | Fix: Settings redrawn only when its own files change (workbench.json, navigation.yaml, mde.json) | [settings](../../tools/CHANGELOG.md) |
| 0.4.71 | Fix: the App view's running application is loaded (its view plugin was not registered) | [running app](../../specs/design/workbench/running-app.md) |
| 0.4.70 | A manifest path left out takes its default folder (Method 0.7.3) | [Method README](../../method/README.md#project-manifest) |
| 0.4.69 | The App view's running application: answers and page records in the Workbench's JSON viewer | [running app](../../specs/design/workbench/running-app.md) |
| 0.4.68 | The App view runs a runtime application with the App Runner (Start, Restart, Stop, Build, Test; its live state) and shows it as it describes itself (server, APIs, meta model, pages); the pages' Under the hood removed | [running app](../../specs/design/workbench/running-app.md) |
| 0.4.67 | Filters as a panel of their own (`Filter`): narrow the panels they apply to, kept in the address; profiles get one for their choice columns; search stays in the list (`@omnibuilder/pages` 0.10.0) | [pages by convention](../../specs/design/framework/pages-by-convention.md#search-and-filters) |
| 0.4.66 | The designer's data check: a field the model defines is never "missing" from the data (optional fields unset) (`@omnibuilder/pages` 0.9.1) | [pages by convention](../../specs/design/framework/pages-by-convention.md) |
| 0.4.65 | The super-user (`AUTH_SUPER_USER_ROLE`): passes every authorization check, never the business rules; traced in the log; with no logins, development only (`@omnibuilder/runtime` 0.19.0) | [super-user](../../specs/design/framework/super-user.md) |
| 0.4.64 | `mdex-app stop`/`status` find the application by its port when `run.json` is lost; only this application's entry is stopped (`@omnibuilder/runtime` 0.18.2) | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.63 | A list a role may not read (403) hides its panels; the rest of the page is drawn (`@omnibuilder/pages` 0.8.1) | [pages by convention](../../specs/design/framework/pages-by-convention.md#what-a-role-may-not-read) |
| 0.4.62 | A page's Under the hood: data map (panels and context, drawn; field mapping), APIs used and made, data shape and JSON, unsaved changes and what Save will send (`@omnibuilder/pages` 0.8.0) | [runtime schemas](../../specs/design/framework/runtime-schemas.md#a-pages-under-the-hood) |
| 0.4.61 | Under the hood: a framework page in every application with the server (address, health), its APIs and its meta model (`@omnibuilder/pages` 0.7.0) | [runtime schemas](../../specs/design/framework/runtime-schemas.md#under-the-hood) |
| 0.4.60 | The page designer in a running application: layouts saved for everyone in `ui.json`, anyone signed in may design, `PUT`/`DELETE /meta/ui/layouts/<page>` (`@omnibuilder/runtime` 0.18.0, `@omnibuilder/pages` 0.6.0); demo `mdex/apps/pages-demo` | [runtime schemas](../../specs/design/framework/runtime-schemas.md#the-ui-schema) |
| 0.4.59 | The workflow part of `/meta`: the capability designs' `processes` (Method 0.7.2, from the `bpmn-process-mode` branch), each BPMN 2.0, checked at start, for OWF to run (`@omnibuilder/runtime` 0.17.0); to be verified by the OWF side | [runtime schemas](../../specs/design/framework/runtime-schemas.md) |
| 0.4.58 | The application's API as OpenAPI 3.1, generated from the model, at `/meta/api` (`@omnibuilder/runtime` 0.16.0) | [runtime schemas](../../specs/design/framework/runtime-schemas.md) |
| 0.4.57 | `/meta` on the existing design: `data-model` and `use-cases` (the capability design schema), `access-control` (the authorization format, with a schema, checked at start), `ui`; scenarios M1–M5 (`@omnibuilder/runtime` 0.15.0) | [runtime schemas](../../specs/design/framework/runtime-schemas.md) |
| 0.4.56 | Runtime schemas and `/meta`: the UI schema (`ui.schema.json`), the UI definition `specs/design/ui.json` checked at start, pages moved there; `/meta`, `/meta/ui`, `/meta/ui/schema`, `/meta/ui/catalog` (`@omnibuilder/runtime` 0.14.0, Method 0.7.1) | [runtime schemas](../../specs/design/framework/runtime-schemas.md) |
| 0.4.55 | The page catalog: every page and what it does; a link names an entity and a function; `mde pages` | [pages by convention](../../specs/design/framework/pages-by-convention.md#the-page-catalog) |
| 0.4.54 | Framework first, step 7: designed dashboards drawn by convention; the application's UI choices in `specs/design/ui.json` (navigation per role, style, profile overrides), served at `GET /ui` (`@omnibuilder/pages` 0.3.0, `@omnibuilder/runtime` 0.13.2) | [pages by convention](../../specs/design/framework/pages-by-convention.md) |
| 0.4.53 | Framework first, step 8: the guide to building on the runtime (mdex `docs/building-an-application.md`); step 9 set up in `samples/hr-runtime2` with a short prompt, to run in a new session | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.52 | ABE retired (Method 0.7.0): the capability groups entities, composition says which are parts, an entity with parts may have a folder; no new grouping concept. `mde verify`, the Workbench tree and entity data, and the runtime's reader (`@omnibuilder/runtime` 0.13.0) follow it, and old layouts read with no migration | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.51 | The pages moved into mdex as `@omnibuilder/pages` 0.2.0, beside the runtime and tested with it; the starter depends on it like the other packages (`@omnibuilder/runtime` 0.12.1) | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.50 | Framework first, step 7: `page-framework` 0.1.0 reads the runtime's model and draws a profile page for each root; `RuntimeApp`; the starter's pages are it (`@omnibuilder/runtime` 0.12.0) | [pages by convention](../../specs/design/framework/pages-by-convention.md) |
| 0.4.49 | Framework first, step 6, first part: composition. Method 0.6.1 keeps a relationship's `kind`; the runtime cascades a parent's delete to its composition children (`@omnibuilder/runtime` 0.11.0). Removing ABE is inventoried in the spec, to do | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.48 | Framework first, steps 3–5: `mde init --stack mde-runtime` writes the runtime's starter; the App Runner (`mdex-app`); the runtime serves `mde probe`'s endpoints (`@omnibuilder/runtime` 0.10.0) | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.47 | Framework first decided and begun: step 1 (mdex studied) and step 2 (the runtime's three defects fixed, `@omnibuilder/runtime` 0.9.1; the tools test the runtime's shipped schema) | [framework first](../../specs/architecture/framework-first.md) |
| 0.4.46 | `mde cost`: a build's cost from the agent's transcripts, subagents included; reproduces hr-dot-net3's $87.70. Set up the hr-runtime trial (`samples/hr-runtime`: hr-dot-net2's requirements, the fixed prompt) | [build cost](../../specs/design/tools/build-cost.md) |

## Next

**First: framework first, phase 1** (decided 2026-12-09; [framework first](../../specs/architecture/framework-first.md)). Its nine steps, in order, are in that spec, starting with step 1, studying mdex. Small Workbench items alongside: CodeMirror for editing `.md`; create `mde.json` when a new folder has none.

**Then: an agent connected by MCP** (decided 2026-12-10; [agent hand-off](../../specs/architecture/agent-handoff.md)). The Workbench hands a Goal to an agent in two ways: A, the folder (copy and paste the prompt; built), and B, MCP, to build. The Workbench serves the project as an MCP server:

- **tools:** `bootstrap`, `read`, `list`, `write` (only under the Method's paths), `run` (named `mde` commands only, no shell), `status`;
- **access:** a key per project and Goal, with an expiry, and every call logged and shown live;
- **the hand-off:** a "Connect an agent" screen with the URL, the key and a prompt to paste;
- **reaching it:** a tunnel for a local Workbench.

Open when built: transport and authorization, whole-file writes or edits, who starts the tunnel, and the cost against the folder.

**Then, or alongside: the Workbench separation:**

| # | Step | Done when |
|---|---|---|
| — | Customizer, later releases: layout, then behaviour | each specified in [customizer](../../specs/design/workbench/customizer.md) before it is built |
| 3 | `FileService` split: a core `DocumentService` and a `method-documents` component with document enhancers, save validators and path resolvers | no Method word in the core; the core context declares core keys only |
| 4 | Review, then AI Assist, running app, custom views, entity data: one component per step, as annotations | each removes its placeholders from `app.js` and its rules from `style.css`; review's section leaves `index.html` |
| 5 | The server kernel: a `Router` with middleware; a `ProjectBundle` class composes a project's services; the rest of the security fixes | `main.ts` and `dispatch.ts` hold no route list |
| 6 | The shell: what is left in `app.js` and `style.css` is the core's, split into classes | `app.js` has no placeholders; `style.css` is `core.css` |

Each step ends with the tests passing and a tools version, and updates the specs it changes.

## Measures

- placeholders left in `app.js`: about 71 at the start; annotations' removed in 0.4.37;
- lines of `style.css` moved into components: annotations' 52 rules in 0.4.38;
- the size of the core against the components; the boundary tests' checks.

## Open items

- `app-host.js` and `review.js` mark their chrome `data-annotations-ui` so annotations ignores it; a core attribute should replace it.
- AI Assist's mode is still read by the core's project context (`context.ts`), and the core's `WorkbenchPlugins` type still lists it; both move with step 3 (the core context holding core keys only).
- Suggest hides only when the core says no document is open; a way of opening the running app that skips navigation could leave it shown. A browser test on an app page would show it.
