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

What a good prototype looks like, and how to check it: the application shown before it is built, in four visuals the user can correct (use cases and the logical data model, the data with its navigation, the site navigation, and the web pages), on the MDE runtime against JSON data: the pages are the framework's (`@omnibuilder/pages`), drawn from the design, with no backend code and no SQL.

It governs: the requirements and design Specs the prototype shows, the runtime's JSON data, and the diagrams under `specs/requirements/diagrams/` and `specs/design/diagrams/`.

## Outputs

| Output | Where | When |
|---|---|---|
| Use-case and data model diagrams | `specs/requirements/diagrams/use-cases.md`, `specs/requirements/diagrams/erd.md` (conceptual: the main entities), `specs/requirements/diagrams/erd-<capability>.md` (logical, one per capability) | step 1 |
| Primary entities' data profiles and sample data | the entity specs, and the runtime's seed (`app/data/seed.json`) | step 2: the prototype is usable from here |
| Agreed page set and navigation | compact Prototype page set section in `specs/design/page-set.md`; approval in Current Work | step 3, including when step 4 is omitted |
| The pages: on the runtime the framework's, with what the conventions leave open in `ui.json` and pages of the application's own only where needed; on a full stack, a generated frontend | `specs/design/ui.json`, `app/frontend/` | step 4 |

## Composed behavior

### Entity placement  `[feature: business-requirements-entity-placement]`

- Step 1 proposes the main entities before their parts: the Conceptual Data Model first (the main entities by capability and how they relate), then each capability's Logical Data Model. Step 2's primary entities are the main entities: those no composition makes another's part.

### Industry patterns  `[feature: industry-patterns]`

- The first step's conceptual model is proposed from the matching pattern's Simple variant and the common concepts it selects, so the user corrects a plausible model rather than building one from nothing; what the prototype leaves out stays listed in the Domain for later.

### Prototype in four visuals  `[feature: prototype]`

The prototype is built in four steps, in this order. Each step is shown to the user, who corrects it or says go; a correction goes into the Specs, and the step is shown again. A later step does not start while an earlier one is still being corrected.

**The prototype is usable after step 2.** The runtime runs the design as written, so once the sample data exists the user tries the application in its own pages (`npm start`, or Start in the Workbench's App view), with no code: the framework (`@omnibuilder/pages`) draws each main entity's profile page (its list, a record, its related records, its parts edited in place), create and edit forms, state changes (Deactivate, Approve) as the roles allow, and a menu per role. Step 3 agrees the page set; step 4 chooses what the conventions leave open.

1. **Use cases and the data model.** From the conceptual requirements, render the [use-case diagram](../../metamodel/requirements/diagrams/use-case-diagram.md) (`specs/requirements/diagrams/use-cases.md`), the [conceptual data model diagram](../../metamodel/requirements/diagrams/conceptual-data-model-diagram.md) (`specs/requirements/diagrams/erd.md`: the main entities by capability and how they relate), and each capability's [logical data model diagram](../../metamodel/requirements/diagrams/logical-data-model-diagram.md) (`specs/requirements/diagrams/erd-<capability>.md`: its entities with their attributes), each a page of its own in the form its concept gives (Mermaid), at the Simple level of detail. The question for the user: are these the right actors, goals, things, and relationships?
2. **The data, with navigation.** The primary entities are the main entities: those no composition makes another's part, the ones the business is about, where a user starts. For each, give a data profile: what identifies a record to people (its display label), its main attributes, its states, and the related entities it leads to. Write sample data for them in the runtime's seed file, `app/data/seed.json`: a small, connected, fictional set with realistic labels and the states and relationships the model supports. Its form: each entity's name, as its spec titles it, with a list of records (`{ "Employee": [ { "id": "e1", "fullName": "Ada Lovelace", "status": "Active" } ], "Assignment": [ { "employee": "e1" } ] }`). Give each record that others reference an `id`, and list an entity before the entities that reference it; required attributes must be present, and state values are the states the spec names. The seed is loaded on the first run into `app/data/data.json`, the live data; delete that file to reload the seed after changing it. The runtime reads the entity specs as written (see [Entity](../../metamodel/requirements/model/entity.md)), so the data needs no other model. The user browses it in the Workbench's live data view: a primary entity's list, one record's profile, and from there its related records. The question: is this the right information, and does it hang together?
3. **The site navigation.** From the use cases and the primary entities, propose the page set the UI conventions give, as the [UI design](../design/ui-design.md) Target asks (one line per page: its purpose, its main entity, the roles that use it; each role's landing page its dashboard, one panel per Critical Success Factor), in the conversation, with the [navigation diagram](../../metamodel/design/diagrams/navigation-diagram.md) that draws it (`specs/design/diagrams/navigation.md`): each role's entry, the pages, and the links between them. Once agreed, record it as the application's **page set**, a Design Spec of its own, `specs/design/page-set.md` (type `design`): each page's purpose, primary entity or use case, roles, and navigation links or entry points. Keep it current when the user changes the navigation, and link it from Current Work with the approval recorded there. This preserves the decision across sessions even when no frontend is generated; it does not require detailed page specifications or a UI catalog. The question: can each role get from where it starts to what it needs?
4. **The web pages.** On the runtime the pages are the framework's, drawn from the design with no page written ([the `mdex` Target](mdex.md), its pages Feature). What the agreed page set needs beyond the conventions goes in `specs/design/ui.json`: each role's landing page and menu (`navigation`), a profile's columns, filters, hidden fields and children (`profiles`), dashboards (`pages`). A page of the application's own only for what a profile page can't do (a step-by-step flow), as page JSON passed to `<RuntimeApp pages={{ … }} />` in `app/frontend/src/main.tsx`. Read the runtime's guide for its formats (`docs/building-an-application.md` in the mdex repository). On a full stack, generate the frontend from the agreed page set in the stack's frontend technology and UI profile (a React app with Carbon for `nest-carbon`), calling the MDE runtime's API until the application has its own:

   | Request | Does |
   |---|---|
   | `GET /model` | the entities, their attributes, relationships, and operations |
   | `GET /api/<entity>`, `GET /api/<entity>/<id>` | a list, or one record, with display labels for its related records (`_labels`) |
   | `POST /api/<entity>`, `PATCH /api/<entity>/<id>`, `DELETE /api/<entity>/<id>` | create, update, delete |
   | `POST /api/<entity>/<operation>` | a domain operation (submit, approve, …), with the record's `id` in the body |
   | `POST /use-cases/<name>/run` | run a use case |

   **Who is calling.** The runtime enforces the caller's permissions as `specs/design/authorization.json` states them, derived from the use cases by `mde authorization` ([Authorization](../../metamodel/design/model/authorization.md)); with no file and no Authorization table, everyone may do everything. Who the caller is depends on `AUTH_MODE` in `.env` ([authentication](../../stacks/README.md#authentication-on-node-ai-mdeauth)):

   - **Before users** (`none`, the default while no entity applies [User Account](../../optional-features/security/user-account.md)): each request sends `x-role` and `x-actor` for the role the user is acting as (a simple chooser in the page header), trusted as sent.
   - **With users** (`local`, the default once an entity applies User Account): the entities whose records are people (an Employee, a Client Contact) apply User Account in their design (`"user-account": { "email": "email", "name": "fullName", "roles": ["employee"] }`), and the runtime gives each record its user. A user who is no record (the administrator) is in the seed's `$users`, with a password. `.env` gives `AUTH_SECRET` (at least 32 characters), `AUTH_ADMIN_ROLE`, and in development `AUTH_BYPASS=1`. The pages log in at `/login` through the runtime's `/auth` routes: `GET /auth/settings` says the mode; with the bypass on, `GET /auth/users` lists the users to pick and `POST /auth/login-as` logs in as one; otherwise `POST /auth/login` with email and password. The session is a cookie, so every call is made with `credentials: "include"` and no role headers; a `401` returns to `/login`; `GET /auth/me` gives the signed-in user (its name, roles, and the records it is) for the header; `POST /auth/logout` signs out.

   The runtime accepts calls from local development origins, with their cookies, so a frontend on its own development server (a Vite app on `localhost:5173`) calls it directly.

   - **One data-access module.** A page of the application's own never calls the runtime itself: every call goes through one module of the frontend (`app/frontend/src/api.ts` in the starter), which offers what the pages need (list, get, create, update, delete, an operation) in the application's terms, and alone knows the runtime's paths and who is calling (the role header, or the session cookie). On a full stack, when the application gets its own backend, the module calls the backend's `API_BASE`, and `.env` chooses between them: the pages stay as they are ([configured data sources](../../features/prototyping/data-source-switch.md)). The runtime keeps its log in `app/logs/runtime.log`, as much as `MDE_LOG_LEVEL` in `.env` says: `error`, `warn` (and each refusal, with its code and rule), `info` (and each request; the default), or `debug` (and what the engine did).
   - **The application's own code** is `app/backend/app.ts` (its `entityClasses`, or an `Application` subclass when it needs a component of its own) and an [Entity Class](../../metamodel/design/model/entity-class.md) per entity that needs one, beside it: the function of each `code` rule, and a method for each **custom operation** (an operation of the design that is neither CRUD nor a transition, such as `approve`), generated by the AI, changing records only through `ctx.tx.run`. A custom operation without its method stops the model from loading.
   - **Tests, written by the AI** ([the `mdex` Target](mdex.md), its tests Feature): `app/tests/*.test.ts` through the API against the running application (`MDE_APP_URL`): each business rule accepted and refused, each operation allowed and refused per role. `npm run verify` starts the application and runs them; `mde:test` (`mdex-app test`) runs them against it running, as `mde verify` does. For a prototype they're optional; never changed to make a run pass.
   - **One process, one port.** The application is the runtime, run by the App Runner: `npm start` (`mdex-app start`, in the background, returning once it answers), `npm stop`, `npm run status`, on the application's one port (`MDE_RUNTIME_PORT` in `.env`, default 3092), separate from the Workbench. It serves the API (`/api`, `/auth`, `/help`, `/model`, `/meta` …, from its root: `http://localhost:3092/api/Customer`), the application's own routes (its `Application`'s `handleRequest`), and **its pages**, `app/frontend/`: in development through Vite inside the runtime (hot reload, nothing built), in production the built files (`npm run build`). The pages call **their own origin** (`/api/…`): no runtime address to look up, no cross-origin requests. `MDE_SERVE_PAGES=false` turns the pages off, for pages hosted elsewhere, which then call the runtime across origins (`MDE_RUNTIME_ORIGINS`). Its store is `.env`'s: `MDE_PERSISTENCE=json` (`app/data/data.json`) or `postgres` (the application's own database, in the tables and columns its design names).
   - **Nothing is built to start.** The runtime runs the application's TypeScript (`app/backend/app.ts`, its Entity Classes) as it is, and Vite transforms the pages as they are asked for. A build is for production (a bundle of the pages) and for the type check, which `mde verify` runs.
   - **Which application.** The pages are served by their own application's runtime, so they never name one.
   - **Errors show.** A failed call is shown on the page with the runtime's message; it never renders as an empty list.
   - **Its home in the Workbench.** The starter's `package.json`, at the project root, holds the App Runner's scripts and the Method's roles over them (`mde:start` is `mdex-app start`: [runtime scripts](../../features/server/app-runtime-scripts.md)); the port is `.env`'s alone ([configuration](../../features/server/env-contract.md)). The Workbench's App view runs it through the App Runner (Start, Restart, Stop, Build, Test), shows its live state, opens it (Launch), and reads it as it describes itself (`/health`, `/meta`). Run `npm install` once, so the first start works.

   The user tries the pages against the same JSON data as step 2. The question: is this the right interaction?

Everything behind the pages comes from the Specs and the JSON data: a correction about meaning (an attribute, a relationship, a rule, who may do what) goes into the Specs, and the runtime shows it; a correction about the pages goes into the generated frontend. Write no backend code, SQL, or migrations for a prototype. When the runtime cannot do something the pages need, say so and record it as a limitation; do not work around it with backend code.

### Use-case wizards  `[feature: use-case-wizards]`

- When the prototype has pages (step 4), they include the use-case launcher and wizards, reading the use cases from the runtime's `GET /use-cases` (actors, preconditions, flow, operations, outcome), each step embedding the prototype's own page for it, the same way as in the built application. With no pages, the Workbench's Live use-case walkthrough plays this part.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/prototype.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
