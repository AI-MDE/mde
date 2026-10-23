---
type: target
id: prototype
title: Prototype
applies_when:
  - the current Goal is a prototype under the Prototyping Strategy, shown on the MDE runtime
stage: prototype
---

# Prototype

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good prototype looks like, and how to check it: the application shown before it is built, in four visuals the user can correct (use cases and the logical data model, the data with its navigation, the site navigation, and the web pages), on the MDE runtime against JSON data: the pages are generated against the runtime's API, with no backend code and no SQL.

It governs: the requirements and design Specs the prototype shows, the runtime's JSON data, and the diagrams under `specs/requirements/diagrams/` and `specs/design/diagrams/`.

## Outputs

| Output | Where | When |
|---|---|---|
| Use-case and data model diagrams | `specs/requirements/diagrams/use-cases.md`, `specs/requirements/diagrams/erd.md` (conceptual: the ABEs), `specs/requirements/diagrams/erd-<abe>.md` (logical, one per ABE) | step 1 |
| Primary entities' data profiles and sample data | the entity specs, and the runtime's seed (`app/data/seed.json`) | step 2: the prototype is usable from here |
| Agreed page set and navigation | compact Prototype page set section in `specs/design/page-set.md`; approval in Current Work | step 3, including when step 4 is omitted |
| The pages, optional: a generated frontend calling the runtime's API | where the stack's frontend lives (for example `app/frontend/`), or `app/prototype/` with no stack | step 4, when the user wants them |

## Composed behavior

### ABEs  `[feature: business-requirements-abe]`

- Step 1 proposes the ABEs before their entities: the Conceptual Data Model first (the ABEs by capability and how they relate), then each ABE's Logical Data Model. Step 2's primary entities are the ABEs' Primary Entities.

### Enhanced use case (preview)  `[feature: enhanced-use-case]`

- The use case wizard walks the Flow step by step: each step shows the page of the operation it runs (its Create form, its records to choose from, the chosen record's form, or its state change run on a chosen record), a wait as a step of its own, and the alternatives that branch from that step; the last step shows the named outcomes.

### Executable workflow (preview)  `[feature: executable-workflow]`

- On the MDE runtime, an application with a process sets `MDE_PROCESSES=bpmn` (@ai-mde/process-bpmn): the runtime deploys each process of the design when it starts, at its version, runs it on the application's work items as its own principal (`processEngine`), and keeps its state in the application's database.

### Industry patterns  `[feature: industry-patterns]`

- The first step's conceptual model is proposed from the matching pattern's Simple variant and the common concepts it selects, so the user corrects a plausible model rather than building one from nothing; what the prototype leaves out stays listed in the Domain for later.

### Prototype in four visuals  `[feature: prototype]`

The prototype is built in four steps, in this order. Each step is shown to the user, who corrects it or says go; a correction goes into the Specs, and the step is shown again. A later step does not start while an earlier one is still being corrected.

**The prototype is usable after step 2.** The runtime runs the entity specs as written, so once the sample data exists the user tries the application live in the Workbench, with no code: each entity's list, a record's profile and its related records, create and edit forms, state changes (Deactivate, Approve), and use cases run step by step. The Workbench serves the same as an API. Step 3 agrees the page set; step 4, generated pages, is optional.

1. **Use cases and the data model.** From the conceptual requirements, render the [use-case diagram](../../metamodel/requirements/use-case-diagram.md) (`specs/requirements/diagrams/use-cases.md`), the [conceptual data model diagram](../../metamodel/requirements/conceptual-data-model-diagram.md) (`specs/requirements/diagrams/erd.md`: the [ABEs](../../metamodel/requirements/abe.md) by capability and how they relate), and each ABE's [logical data model diagram](../../metamodel/requirements/logical-data-model-diagram.md) (`specs/requirements/diagrams/erd-<abe>.md`: its entities with their attributes), each a page of its own in the form its concept gives (Mermaid), at the Simple level of detail. The question for the user: are these the right actors, goals, things, and relationships?
2. **The data, with navigation.** The primary entities are the ABEs' Primary Entities: the ones the business is about, where a user starts. For each, give a data profile: what identifies a record to people (its display label), its main attributes, its states, and the related entities it leads to. Write sample data for them in the runtime's seed file, `app/data/seed.json`: a small, connected, fictional set with realistic labels and the states and relationships the model supports. Its form: each entity's name, as its spec titles it, with a list of records (`{ "Employee": [ { "id": "e1", "fullName": "Ada Lovelace", "status": "Active" } ], "Assignment": [ { "employee": "e1" } ] }`). Give each record that others reference an `id`, and list an entity before the entities that reference it; required attributes must be present, and state values are the states the spec names. The seed is loaded on the first run into `app/data/data.json`, the live data; delete that file to reload the seed after changing it. The runtime reads the entity specs as written (see [Entity](../../metamodel/requirements/entity.md)), so the data needs no other model. The user browses it in the Workbench's live data view: a primary entity's list, one record's profile, and from there its related records. The question: is this the right information, and does it hang together?
3. **The site navigation.** From the use cases and the primary entities, propose the page set the UI conventions give, as the [UI design](../design/ui-design.md) Target asks (one line per page: its purpose, its main entity, the roles that use it; each role's landing page its dashboard, one panel per Critical Success Factor), in the conversation, with the [navigation diagram](../../metamodel/design/navigation-diagram.md) that draws it (`specs/design/diagrams/navigation.md`): each role's entry, the pages, and the links between them. Once agreed, record it as the application's **page set**, a Design Spec of its own, `specs/design/page-set.md` (type `design`): each page's purpose, primary entity or use case, roles, and navigation links or entry points. Keep it current when the user changes the navigation, and link it from Current Work with the approval recorded there. This preserves the decision across sessions even when no frontend is generated; it does not require detailed page specifications or a UI catalog. The question: can each role get from where it starts to what it needs?
4. **The web pages (optional).** When the user wants to see the application's own look and page flow rather than the Workbench's generic views, generate the frontend directly from what the user has agreed: the requirements, the data profiles, and the page set and navigation of step 3. Beyond the compact recorded page set, no detailed page specs or UI catalog are required for a prototype; the pages are the design the user tries. Write them in the chosen stack's frontend technology and UI profile (a React app with Carbon for `nest-carbon`), where the stack's frontend lives in the App area (for example `app/frontend/`), so they can be carried into the build; with no stack chosen yet, plain static pages in `app/prototype/` with a neutral style. The pages call the MDE runtime's API, which the Workbench serves for the application (`mde workbench <app>`, by default `http://localhost:3091`), not a backend of their own:

   | Request | Does |
   |---|---|
   | `GET /model` | the entities, their attributes, relationships, and operations |
   | `GET /api/<entity>`, `GET /api/<entity>/<id>` | a list, or one record, with display labels for its related records (`_labels`) |
   | `POST /api/<entity>`, `PATCH /api/<entity>/<id>`, `DELETE /api/<entity>/<id>` | create, update, delete |
   | `POST /api/<entity>/<operation>` | a domain operation (submit, approve, …), with the record's `id` in the body |
   | `POST /use-cases/<name>/run` | run a use case |

   **Who is calling.** The runtime enforces the caller's permissions as `specs/design/authorization.json` states them, derived from the use cases by `mde authorization` ([Authorization](../../metamodel/design/authorization.md)); with no file and no Authorization table, everyone may do everything. Who the caller is depends on `AUTH_MODE` in `.env` ([authentication](../../architecture/domain-and-access.md#authentication)):

   - **Before users** (`none`, the default while no entity applies [User Account](../../optional-features/security/user-account.md)): each request sends `x-role` and `x-actor` for the role the user is acting as (a simple chooser in the page header), trusted as sent.
   - **With users** (`local`, the default once an entity applies User Account): the entities whose records are people (an Employee, a Client Contact) apply User Account in their design (`"user-account": { "email": "email", "name": "fullName", "roles": ["employee"] }`), and the runtime gives each record its user. A user who is no record (the administrator) is in the seed's `$users`, with a password. `.env` gives `AUTH_SECRET` (at least 32 characters), `AUTH_ADMIN_ROLE`, and in development `AUTH_BYPASS=1`. The pages log in at `/login` through the runtime's `/auth` routes: `GET /auth/settings` says the mode; with the bypass on, `GET /auth/users` lists the users to pick and `POST /auth/login-as` logs in as one; otherwise `POST /auth/login` with email and password. The session is a cookie, so every call is made with `credentials: "include"` and no role headers; a `401` returns to `/login`; `GET /auth/me` gives the signed-in user (its name, roles, and the records it is) for the header; `POST /auth/logout` signs out.

   The runtime accepts calls from local development origins, with their cookies, so a frontend on its own development server (a Vite app on `localhost:5173`) calls it directly.

   - **One data-access module.** The pages never call the runtime themselves: every call goes through one module of the frontend (for example `src/data/`), which offers what the pages need (list, get, create, update, delete, an operation, a use case) in the application's terms, and alone knows the runtime's paths, `folder`, and who is calling (the role headers, or the session cookie). `.env` says `SERVER_SOURCE=runtime` ([configuration](../../features/server/env-contract.md)). When the application gets its own backend, the module also calls the backend's `API_BASE`, and `.env` chooses between them: the pages stay as they are, and switching back is a change to `.env` ([configured data sources](../../features/prototyping/data-source-switch.md)). The runtime keeps its log in `app/logs/runtime.log`, as much as `MDE_LOG_LEVEL` in `.env` says: `error`, `warn` (and each refusal, with its code and rule), `info` (and each request; the default), or `debug` (and what the engine did: each operation, record written, and rule checked).
   - **The application's own code** is `app/backend/app.ts` (its `entityClasses`, or an `Application` subclass when it needs a component of its own) and an [Entity Class](../../metamodel/design/entity-class.md) per entity that needs one, beside it: the function of each `code` rule, and a method for each **custom operation** (an operation of the design that is neither CRUD nor a transition, such as `approve`), generated by the AI, changing records only through `ctx.tx.run`. A custom operation without its method stops the model from loading.
   - **Scenarios, written by the AI, run by `mde verify`:**
     - **What:** every operation, use case, business rule (held and refused) and page, as the testing Features require.
     - **The language:** Gherkin in the runtime's steps. `mdex-scenarios --steps` lists them, one line each. When none fits, add your own in `app/tests/steps.mjs`.
     - **In a browser:** tagged `@e2e`, the same phrases run there, on five conventions:
       1. `/login` has a button per role (scenarios run the runtime without users, `AUTH_MODE=none`);
       2. an action is on the design page whose `actions` hold it;
       3. a field is labelled with its attribute's title;
       4. the action's button is named with the operation's title;
       5. a refusal is shown in `role="alert"`.
     - **How they run:** `mde:test` runs them on each store, and prints what the model still lacks: operations, use cases, rules and pages no passing scenario covers.
     - **Never** changed to make a run pass.
   - **One process, one port.** The application is the runtime: `mde runtime` (or `mde:start`), on the application's one port (`MDE_RUNTIME_PORT`, default 3092), separate from the Workbench. It serves the API (`/api`, `/auth`, `/help`, `/model` …, from its root: `http://localhost:3092/api/Customer`), the application's own routes (its `Application`'s `handleRequest`), and **its pages**, `app/frontend/` at their base path: in development through Vite inside the runtime (hot reload, nothing built), in production the built files (built at start when missing or stale). The pages call **their own origin** (`/api/…`): no runtime address to look up, no `config.json`, no cross-origin requests. `MDE_SERVE_PAGES=false` turns the pages off, for pages hosted elsewhere, which then call the runtime across origins (`MDE_RUNTIME_ORIGINS`). Its store is `.env`'s: `MDE_PERSISTENCE=json` (`app/data/data.json`) or `postgres` (the application's own database, in the tables and columns its design names).
   - **Nothing is built to start.** The runtime runs the application's TypeScript (`app/backend/app.ts`, its Entity Classes) as it is, and Vite transforms the pages as they are asked for. A build is for production (a bundle of the pages) and for the type check, which `mde verify` runs.
   - **Which application.** The pages are served by their own application's runtime, so they never name one; the runtime ignores a `folder=` a request carries (one the Workbench needs for its own views).
   - **Errors show.** A failed call is shown on the page with the runtime's message; it never renders as an empty list.
   - **Its home in the Workbench.** The App area's `package.json` (`app/package.json`) has an `mde:start` script that starts the application (the runtime, which serves its pages) on `MDE_RUNTIME_PORT` from the project-root `.env`, and declares its address as `"mde": { "url": "http://localhost:${MDE_RUNTIME_PORT}${BASE_PATH}" }`; no port is written anywhere else ([configuration](../../features/server/env-contract.md)). Like every `mde:start`, it first stops its own previous run, if one is still going, and never a process it did not start ([starting](../../features/server/app-start-contract.md)). The Workbench's App view starts it (Start) and opens it (Launch), with the project's `.env`, and sets `MDE_PROJECT` (and its `VITE_` copy) for it. Where the runtime is, is the `.env`'s alone, for the application's scripts, its pages and the Workbench alike: `MDE_RUNTIME_URL`, else `MDE_RUNTIME_PORT`, else 3092; never the Workbench's own address or port, so an `mde:start` that starts the runtime never takes the Workbench's port. Install the frontend's dependencies, so Start works the first time.

   The user tries the pages against the same JSON data as step 2. The question: is this the right interaction?

Everything behind the pages comes from the Specs and the JSON data: a correction about meaning (an attribute, a relationship, a rule, who may do what) goes into the Specs, and the runtime shows it; a correction about the pages goes into the generated frontend. Write no backend code, SQL, or migrations for a prototype. When the runtime cannot do something the pages need, say so and record it as a limitation; do not work around it with backend code.

### Use-case wizards  `[feature: use-case-wizards]`

- When the prototype has pages (step 4), they include the use-case launcher and wizards, reading the use cases from the runtime's `GET /use-cases` (actors, preconditions, flow, operations, outcome), each step embedding the prototype's own page for it, the same way as in the built application. With no pages, the Workbench's Live use-case walkthrough plays this part.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/prototype.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
