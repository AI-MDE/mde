# Runtime schemas and `/meta`

**Decided 2026-12-09** with the product owner. An application on the MDE runtime is **fully discoverable**: it
describes itself, through one API, in formal artifacts, not documents.

## The decisions

| Decision | Choice |
|---|---|
| What describes an application | **Runtime schemas**: formal artifacts, one per concern, shipped with and versioned with the runtime (`@ai-mde/runtime/schemas/*`, the package's `schemas/` folder). Not documentation, and not one schema for everything |
| The concerns | **UI**, **data model**, **use cases**, **access control** (roles, and who may run each action), **workflow** (its definitions; OWF, bpmnServer4, runs them), and the **API** (OpenAPI) |
| An application's part | its **definition**: one per runtime schema, in its `specs/design/`, valid against that schema, which it names (`$schema`). The runtime validates each when it starts |
| How it is discovered | **`/meta`** at the application's root. `GET /meta` is the index; `GET /meta/<part>` is the definition; `GET /meta/<part>/schema` is the runtime schema |
| Words | "capability" means a **business** capability only. Roles and who may do what are **access control** |
| The first | the **UI** schema. The others follow, one at a time |

## The parts, and what each reuses

The schemas are not new ideas. Each reuses what the Method and the runtime already defined, implemented and
tested; only the UI is new.

| Part | Runtime schema | The application's definition | Reuses | State |
|---|---|---|---|---|
| `data-model` | `capability-design.schema.json` | the capability designs (`specs/design/capabilities/*/design.json`): entities, attributes, relationships, states and transitions, operations, rules, events | the Method's capability design schema (`metamodel/design/model/`), which the runtime already validated every design against | **served** (runtime 0.15.0) |
| `use-cases` | `capability-design.schema.json` | the capability designs' `useCases` | the same schema | **served** |
| `access-control` | `access-control.schema.json` | `specs/design/authorization.json` | the Method's authorization format (`authorization.md`), unchanged; the schema is new, and both existing files are valid against it | **served**, checked at start |
| `ui` | `ui.schema.json` | `specs/design/ui.json` | the capability design schema's `measure` and `conditions`, copied unchanged (a test keeps them equal) | **built** (runtime 0.14.0) |
| `api` | OpenAPI 3.1, the standard's own schema (named, not shipped) | generated from the model on each request (`meta/OpenApiDocument.ts`), never written: every route the runtime serves for the model, each operation with its id (`<Entity>.<operation>`), the rules it can refuse with (`x-mde-rules`), the roles the access control gives it (`x-mde-roles`), and the runtime's refusal body | the Method's API Contract concept and `openapi-contract` Feature, and the runtime roadmap's "OpenAPI from the design" | **served** (runtime 0.16.0) |
| `workflow` | `capability-design.schema.json` (its `processes`), each process a BPMN 2.0 file (OMG's standard) | the capability designs' `processes` (`realizes`, `title`, `version`, `file`), each `specs/design/capabilities/<capability>/processes/<key>.bpmn`, written by the AI from the requirements' workflow | the design built on the `bpmn-process-mode` (mde) and `bpmn-integration` (mdex) branches, **unchanged**: the schema's `processes`, native BPMN files. **Workflow is OWF's** (bpmnServer4), decided 2026-12-09: OWF runs the definitions and owns their instances and tasks. The runtime checks each is there and is BPMN 2.0, and serves them; it does not run them | **served** (runtime 0.17.0), **to be verified by the OWF side** |

**What stays as it was.** `GET /model`, `GET /use-cases` and `GET /capabilities` are the runtime's compiled view of
the model, the runtime contract its callers rely on (`test/runtime-contract/SCENARIOS.md`, C1 to C3: the Workbench's
entity data, system tab, roles view and walkthrough, and the pages). They stay. `/meta` adds the parts as defined,
each valid against its schema (M1 to M5 in the same scenarios).

**Also existing, for later:**
- An older behavioural use-case schema with steps, conditions and branches (`use-case-dsl.schema.json`, in
  `c:\mde\dev\.mde\mde-meta-model\schemas\`), if use cases need more than the design's `useCases`.

## `/meta`

| Request | Answers |
|---|---|
| `GET /meta` | `{ application, runtime, parts: [{ part, schema, version, definition, url }] }`: what the application describes, and where |
| `GET /meta/<part>` | the part: `data-model` and `use-cases` (`{ designs: [{ capability, … }] }`), `access-control`, `ui` |
| `GET /meta/<part>/schema` | its runtime schema |
| `GET /meta/ui/catalog` | the page catalog: the UI's pages resolved against the data model and access control (who may use each, and what it performs) |
| `PUT /meta/ui/layouts/<page>` | the page designer saves a page's layout for everyone: `{ layout, panels? }` checked and written to `ui.json`; 200 `{ page, layout }`, or 400 with the problems |
| `DELETE /meta/ui/layouts/<page>` | back to the original: the page's saved layout removed |

A caller is signed in, as for every request about the application. Every signed-in caller sees the whole
definition. What a role may use is the catalog's `roles`, which the pages apply.

**Anyone signed in may design a page** (decided 2026-12-09), in development and in production; `/meta` says
`design: true` when the running application offers it. The only change `/meta` takes is a page's layout.

## The UI schema

`specs/design/ui.json`, all optional but `$schema`:

```json
{
  "$schema": "@ai-mde/runtime/schemas/ui.schema.json",
  "version": 1,
  "style": { "accent": "#2457c5", "density": "comfortable" },
  "navigation": {
    "manager": { "landing": "sales-dashboard", "menu": ["order", "customer"] }
  },
  "profiles": {
    "StatusType": { "omit": true },
    "Order": { "columns": ["number", "customer", "status"], "hidden": ["internalNote"], "children": ["orderLines"], "tabs": true }
  },
  "pages": {
    "sales-dashboard": { "kind": "dashboard", "title": "Sales", "roles": ["manager"],
      "measures": [{ "title": "Open orders", "entity": "Order", "aggregate": "count", "where": { "status": "Open" } }] },
    "shipping-desk": { "kind": "page", "title": "Shipping desk", "roles": ["manager"],
      "serves": [{ "entity": "Order", "function": "ship" }], "record": "order" }
  }
}
```

- **`style`**: the accent and the density.
- **`navigation`**: per role, the landing page and the menu (page ids). A role with none gets its dashboards,
  then every page it may use.
- **`profiles`**: the overrides of the profile pages the conventions give, per entity (`omit`, `columns`,
  `hidden`, `children`, `tabs`).
- **`pages`**: every page that is not a profile, by id:
  - `dashboard`, with its `measures` (`{ title, entity, aggregate, attribute?, where?, by? }`);
  - `page`, one of the application's own, with what it `serves` (`{ entity, function }`) and its `record`
    parameter.
  
  Both have `title` and `roles`.
- **`layouts`**: written by the page designer, not by hand. By page id, `{ layout, panels? }`: the page's layout
  tree (`page-framework`'s cells and groups, with an `id`), and the panels it adds or changes. A layout for a page
  that does not exist is a problem. **Saved layouts live in `ui.json`** (decided 2026-12-09), so they are part of
  the design, reviewed and versioned with it.
- **Pages move here from the capability design.** A capability design's `pages` (before runtime 0.14.0) are
  still read: its dashboards are merged into the UI definition, and `ui.json` wins on the same id. A new
  design puts its pages in `ui.json`.

**Validated at start.** An invalid `ui.json` stops the application with every problem listed, as an invalid
design does. An unknown entity, role, page id in the navigation, or field in an override is a problem too.

## What the framework does with it

- **The page catalog** (`PageCatalog`, [pages by convention](pages-by-convention.md#the-page-catalog)) is
  built from the UI definition with the data model and access control, and served at `/meta/ui/catalog`.
  `mde pages` writes it to `specs/design/page-catalog.json`.
- **The pages** (`@ai-mde/pages`, `RuntimeApp`) read `/meta/ui` and `/meta/ui/catalog`, apply each saved layout
  to its page, and give the designer (View ▾ → Design this page…) its store: `PUT` and `DELETE /meta/ui/layouts/<page>`.
  Built in runtime 0.18.0 and pages 0.6.0. The demo is `mdex/apps/pages-demo`.
- **The guide** (mdex `docs/building-an-application.md`) explains the UI definition. It is a document; the
  schema is the artifact.

## Under the hood: in the Workbench

What a running application is (its server, health, APIs, meta model) and how each of its pages works (its data map,
panels, APIs, data) is shown in the Workbench's App view, read from `/health` and `/meta`:
[the running application in the Workbench](../workbench/running-app.md). The pages' own Under the hood (`@ai-mde/pages`
0.7.0–0.10.0) was removed in 0.11.0: one place, for the people building the application.
