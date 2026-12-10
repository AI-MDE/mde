---
type: feature
kind: build
id: prototype
title: Prototype in four visuals
origin: mde
impacts:
  - prototype
---

# Prototype in four visuals

## Purpose

Let the user see, and correct, the application before any of it is built: its use cases and data model, its data, its navigation, and finally its pages, all on the MDE runtime against JSON data, with no backend code and no SQL.

## Applicability

Applies when the current Goal is a prototype under the Prototyping Strategy, on the MDE runtime (the default). When the user chooses to build the prototype on a full stack instead, it is the application itself (see the Prototyping Strategy). Steps 1 to 3 do not depend on the stack; only step 4, the pages, is written in the chosen stack's frontend technology and UI profile.

## Impact on prototype

The prototype is built in four steps, in this order. Each step is shown to the user, who corrects it or says go; a correction goes into the Specs, and the step is shown again. A later step does not start while an earlier one is still being corrected.

**The prototype is usable after step 2.** The runtime runs the design as written, so once the sample data exists the user tries the application in its own pages (`npm start`, or Start in the Workbench's App view), with no code: the framework (`@ai-mde/pages`) draws each main entity's profile page (its list, a record, its related records, its parts edited in place), create and edit forms, state changes (Deactivate, Approve) as the roles allow, and a menu per role. Step 3 agrees the page set; step 4 chooses what the conventions leave open.

1. **Use cases and the data model.** From the conceptual requirements, render the [use-case diagram](../../metamodel/requirements/diagrams/use-case-diagram.md) (`specs/requirements/diagrams/use-cases.md`), the [conceptual data model diagram](../../metamodel/requirements/diagrams/conceptual-data-model-diagram.md) (`specs/requirements/diagrams/erd.md`: the main entities by capability and how they relate), and each capability's [logical data model diagram](../../metamodel/requirements/diagrams/logical-data-model-diagram.md) (`specs/requirements/diagrams/erd-<capability>.md`: its entities with their attributes), each a page of its own in the form its concept gives (Mermaid), at the Simple level of detail. The question for the user: are these the right actors, goals, things, and relationships?
2. **The data, with navigation.** The primary entities are the main entities: those no composition makes another's part, the ones the business is about, where a user starts. For each, give a data profile: what identifies a record to people (its display label), its main attributes, its states, and the related entities it leads to. Write sample data for them in the runtime's seed file, `app/data/seed.json`: a small, connected, fictional set with realistic labels and the states and relationships the model supports. Its form: each entity's name, as its spec titles it, with a list of records (`{ "Employee": [ { "id": "e1", "fullName": "Ada Lovelace", "status": "Active" } ], "Assignment": [ { "employee": "e1" } ] }`). Give each record that others reference an `id`, and list an entity before the entities that reference it; required attributes must be present, and state values are the states the spec names. The seed is loaded on the first run into `app/data/data.json`, the live data; delete that file to reload the seed after changing it. The runtime reads the entity specs as written (see [Entity](../../metamodel/requirements/model/entity.md)), so the data needs no other model. The user browses it in the Workbench's live data view: a primary entity's list, one record's profile, and from there its related records. The question: is this the right information, and does it hang together?
3. **The site navigation.** From the use cases and the primary entities, propose the page set the UI conventions give, as the [UI design](../../targets/design/ui-design.md) Target asks (one line per page: its purpose, its main entity, the roles that use it; each role's landing page its dashboard, one panel per Critical Success Factor), in the conversation, with the [navigation diagram](../../metamodel/design/diagrams/navigation-diagram.md) that draws it (`specs/design/diagrams/navigation.md`): each role's entry, the pages, and the links between them. Once agreed, record it as the application's **page set**, a Design Spec of its own, `specs/design/page-set.md` (type `design`): each page's purpose, primary entity or use case, roles, and navigation links or entry points. Keep it current when the user changes the navigation, and link it from Current Work with the approval recorded there. This preserves the decision across sessions even when no frontend is generated; it does not require detailed page specifications or a UI catalog. The question: can each role get from where it starts to what it needs?
4. **The web pages.** On the runtime the pages are the framework's, drawn from the design with no page written ([the `mdex` Target](../../targets/app/mdex.md), its pages Feature). What the agreed page set needs beyond the conventions goes in `specs/design/ui.json`: each role's landing page and menu (`navigation`), a profile's columns, filters, hidden fields and children (`profiles`), dashboards (`pages`). A page of the application's own only for what a profile page can't do (a step-by-step flow), as page JSON passed to `<RuntimeApp pages={{ … }} />` in `app/frontend/src/main.tsx`. Read the runtime's guide for its formats (`docs/building-an-application.md` in the mdex repository). On a full stack, generate the frontend from the agreed page set in the stack's frontend technology and UI profile (a React app with Carbon for `nest-carbon`), calling the MDE runtime's API until the application has its own:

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

   - **One data-access module.** A page of the application's own never calls the runtime itself: every call goes through one module of the frontend (`app/frontend/src/api.ts` in the starter), which offers what the pages need (list, get, create, update, delete, an operation) in the application's terms, and alone knows the runtime's paths and who is calling (the role header, or the session cookie). On a full stack, when the application gets its own backend, the module calls the backend's `API_BASE`, and `.env` chooses between them: the pages stay as they are ([configured data sources](../prototyping/data-source-switch.md)). The runtime keeps its log in `app/logs/runtime.log`, as much as `MDE_LOG_LEVEL` in `.env` says: `error`, `warn` (and each refusal, with its code and rule), `info` (and each request; the default), or `debug` (and what the engine did).
   - **The application's own code** is `app/backend/app.ts` (its `entityClasses`, or an `Application` subclass when it needs a component of its own) and an [Entity Class](../../metamodel/design/model/entity-class.md) per entity that needs one, beside it: the function of each `code` rule, and a method for each **custom operation** (an operation of the design that is neither CRUD nor a transition, such as `approve`), generated by the AI, changing records only through `ctx.tx.run`. A custom operation without its method stops the model from loading.
   - **Tests, written by the AI** ([the `mdex` Target](../../targets/app/mdex.md), its tests Feature): `app/tests/*.test.ts` through the API against the running application (`MDE_APP_URL`): each business rule accepted and refused, each operation allowed and refused per role. `npm run verify` starts the application and runs them; `mde:test` (`mdex-app test`) runs them against it running, as `mde verify` does. For a prototype they're optional; never changed to make a run pass.
   - **One process, one port.** The application is the runtime, run by the App Runner: `npm start` (`mdex-app start`, in the background, returning once it answers), `npm stop`, `npm run status`, on the application's one port (`MDE_RUNTIME_PORT` in `.env`, default 3092), separate from the Workbench. It serves the API (`/api`, `/auth`, `/help`, `/model`, `/meta` …, from its root: `http://localhost:3092/api/Customer`), the application's own routes (its `Application`'s `handleRequest`), and **its pages**, `app/frontend/`: in development through Vite inside the runtime (hot reload, nothing built), in production the built files (`npm run build`). The pages call **their own origin** (`/api/…`): no runtime address to look up, no cross-origin requests. `MDE_SERVE_PAGES=false` turns the pages off, for pages hosted elsewhere, which then call the runtime across origins (`MDE_RUNTIME_ORIGINS`). Its store is `.env`'s: `MDE_PERSISTENCE=json` (`app/data/data.json`) or `postgres` (the application's own database, in the tables and columns its design names).
   - **Nothing is built to start.** The runtime runs the application's TypeScript (`app/backend/app.ts`, its Entity Classes) as it is, and Vite transforms the pages as they are asked for. A build is for production (a bundle of the pages) and for the type check, which `mde verify` runs.
   - **Which application.** The pages are served by their own application's runtime, so they never name one.
   - **Errors show.** A failed call is shown on the page with the runtime's message; it never renders as an empty list.
   - **Its home in the Workbench.** The starter's `package.json`, at the project root, holds the App Runner's scripts and the Method's roles over them (`mde:start` is `mdex-app start`: [runtime scripts](../server/app-runtime-scripts.md)); the port is `.env`'s alone ([configuration](../server/env-contract.md)). The Workbench's App view runs it through the App Runner (Start, Restart, Stop, Build, Test), shows its live state, opens it (Launch), and reads it as it describes itself (`/health`, `/meta`). Run `npm install` once, so the first start works.

   The user tries the pages against the same JSON data as step 2. The question: is this the right interaction?

Everything behind the pages comes from the Specs and the JSON data: a correction about meaning (an attribute, a relationship, a rule, who may do what) goes into the Specs, and the runtime shows it; a correction about the pages goes into the generated frontend. Write no backend code, SQL, or migrations for a prototype. When the runtime cannot do something the pages need, say so and record it as a limitation; do not work around it with backend code.

## Verify

- `authorization-current` [prototype · check] For role-based behavior: is `specs/design/authorization.json` current with the use cases (`mde authorization --check`)?
  ```check
  Then the `authorization` must be the one the use cases derive
  ```

## Audit

- Were the use-case diagram, the conceptual data model, and each capability's logical data model rendered from the current requirements, shown, and confirmed before data was written?
- Does each primary entity have a data profile and connected, fictional sample data in the runtime's JSON data, browsable from its list to a record and its related records?
- Does the agreed page set give each role an entry and reach what each role needs, and is it recorded in `specs/design/page-set.md` with its approval linked from Current Work, including when no frontend was generated?
- On the runtime: are the pages the framework's, with what the conventions leave open chosen in `ui.json`, and a page of the application's own only where a profile page can't serve, every call through one data-access module? On a full stack: was the frontend generated from the agreed page set, in the stack's frontend technology and UI profile, calling the runtime's API through one data-access module? With users: does every entity whose records are people apply User Account, does `/login` log in through `/auth` (the picker only with the bypass on), and does a request with no session get `401`? Does `npm start` (the App Runner) start it, so the Workbench's App view starts and opens it?
- Was each step shown to the user and confirmed before the next began, and does the prototype contain no backend code, SQL, or migrations?
