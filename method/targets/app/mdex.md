---
type: target
id: mdex
title: An application on the MDE runtime
applies_when:
  - the application is built on the MDE runtime (the `mde-runtime` stack)
stage: capabilities
---

# An application on the MDE runtime

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good application on the MDE runtime looks like, and how to check it: the application is its design and the framework (`@omnibuilder/runtime`, `@omnibuilder/pages`, `@omnibuilder/auth`), and the AI writes only what the framework can't know. On this stack it takes the place of the API, persistence, server, web UI, testing and run-app Targets, whose Features describe code the framework already is. The design itself is held by the application design and UI design Targets, as on any stack.

It governs: the Entity Classes, the seed, the tests, the pages of the application's own, and the starter's files.

## Outputs

| Output | Where | When |
|---|---|---|
| Entity Classes, only for what the design can't say | `app/backend/`, named in `app/backend/app.ts` | as a capability needs one |
| Sample records | `app/data/seed.json` | with the first capability |
| Tests of the rules and of who may do what, through the API | `app/tests/*.test.ts` | with each capability |
| Pages of the application's own, only where a profile page can't serve | `app/frontend/` (page JSON, through `src/api.ts`) | when one is needed |
| The starter's files, as the starter wrote them | `package.json` (its scripts and the Method's roles), `app/frontend/vite.config.ts`, `index.html`, `tsconfig.json` | from `mde init --stack mde-runtime` |

## Composed behavior

### Runtime automation integration  `[feature: app-runtime-scripts]`

On the MDE runtime the roles are the starter's, each filled by the App Runner (`mdex-app`); the application
writes none of them:

| Role | Script |
|---|---|
| `mde:install` | `npm install` |
| `mde:build` | `mdex-app build`: the pages for production, recorded in `evidence/tests/raw/build.json` (the backend isn't built: the runtime runs its TypeScript) |
| `mde:test` | `mdex-app test`: `app/tests/` against the running application, starting nothing (start it first, `npm start`, before `mde verify`); JUnit results in `$MDE_RESULTS_DIR` |
| `mde:start` | `mdex-app start`: in the background on `MDE_RUNTIME_PORT`, returning once it answers; `npm stop` stops it |
| `mde:health` | `mdex-app status`: exit 0 when it runs |

An application made before the starter declared them (runtime 0.21) adds these five lines to its `package.json`.

### Framework first  `[feature: framework-first]`

**Read the runtime's guide, not the framework's source:** `docs/building-an-application.md` in the mdex repository
(the stack's `guide`). It says what to write, in what format, and what the framework already does.

**What the application writes, and nothing else:**

| What | Where |
|---|---|
| The design, compiled from the requirements | `specs/design/`: a `design.json` per capability, `authorization.json` (`mde authorization`), `catalog.json`, `ui.json` (navigation, style) and a file per page in `pages/` for what the conventions don't choose |
| Entity Classes, only for what the design can't say | `app/backend/` (see the Entity Classes Feature) |
| Sample records | `app/data/seed.json` |
| Tests of its rules and of who may do what | `app/tests/` (see the tests Feature) |
| A page of its own, only where a profile page can't serve | `app/frontend/` (see the pages Feature) |

**What it never writes:** a server, a router or a controller; data access, SQL or migrations; login, sessions or
authorization code; a page for what a profile page shows; build or run scripts, or tooling the starter gives. When
the framework can't do something the application needs, say so and record it as a limitation or a Question; don't
work around it with code of its own.

**The starter's files stay the starter's:** `package.json`'s scripts (the App Runner's, and the Method's roles over
them), `app/frontend/vite.config.ts`, `index.html`, `tsconfig.json`. An application adds to them only what its own
code needs (a dependency of an Entity Class).

### Entity Classes, only for what the design can't say  `[feature: mdex-entity-classes]`

- **Write a class only for an entity that needs one,** subclassing the runtime's `EntityClass`, named in the
  application's `entityClasses` (`app/backend/app.ts`).
- **It holds only:**
  - a `code` rule's method (the design's `method`): true, or refuse with the reason;
  - a custom operation, named as in the design (neither CRUD nor a transition);
  - a hook (`beforeCreate`, `afterUpdate`, …), which calls `super`.
- **It changes records only through `ctx.tx.run`:** each step authorized, checked and audited, in the one
  transaction. Never open a transaction, skip authorization, or write a record another way.
- **A rule a condition can say is a design rule** (`constraint`, `precondition`, `unique`), not a method.
- A record-scope rule beyond the Features (who sees which records) is an `Authorizer` given in `configure(c)`: ask
  before writing one.

### The framework's pages  `[feature: mdex-pages]`

- **By convention, with no page written:** each main entity's profile (its list, the chosen record, the records that
  refer to it, its parts edited in place), the operations each role may run, dashboards from the design's measures,
  and a menu per role. What the conventions leave open is chosen in the UI definition, **one file per page**:
  `specs/design/ui.json` holds only what is the whole application's (`navigation` per role, `style`), and
  `specs/design/pages/<page id>.json` each page the conventions don't give as it is: a profile page's overrides
  (`entity`, and `profile`: columns, filters, hidden fields, children), a dashboard or a page of the application's own
  (`page`). A page that needs nothing has no file. Each is valid against `@omnibuilder/runtime/schemas/ui.schema.json`
  (`$defs/pageFile` for a page's file); `mde verify` checks them as the runtime will.
- **Layouts** are the page designer's, saved in the page's own file (`layout`, `panels`) by whoever designs the page in
  place: never written by the agent.
- **A page of its own, only for what a profile page can't do** (a step-by-step flow, a measure no condition can say):
  a page JSON (its `context`, `lookups`, `panels`, `layout`) passed to `<RuntimeApp pages={{ … }} />`, using the
  framework's panel types or the application's own registered ones (`Extensions`). Every call to the runtime goes
  through one module, `app/frontend/src/api.ts`.
- **A link names an entity and a function,** never a page: the page set you wrote in the UI design (its pages, the
  entity or use case each serves) says which page performs it; the running application serves the same as its page
  catalog (`/meta/ui/catalog`). `mde pages` writes that catalog to a file only when there is a capability design.
- Help comes from each attribute's and entity's `description` in the design: write descriptions for what the name
  doesn't make obvious.

### A prepared environment  `[feature: mdex-prepared]`

- **When:** once the architecture is confirmed and the design is complete (Guided: the first capability's design,
  before the skeleton; Prototype: after its step 2), run `mde prepare`. Run it again when the stack or the design's
  persistence, logins or roles change; it is idempotent.
- **What it does** (mde tools, `mde prepare`):
  - checks the project and its stack, and that the design loads;
  - writes the starter's missing files and the script roles;
  - installs when needed;
  - runs the framework's smoke test: a skeleton application, in a scratch folder;
  - writes `.env` from `.env.example`, with logins when the design has people who sign in (`user-account`);
  - checks persistence (creating a PostgreSQL database when missing) and the port;
  - dry-runs the application: started, healthy, logins, the pages built, the tests, stopped.

  It records what it did in `evidence/prepare/prepare.json` and a *Prepared* line in Status.
- **From then on:** build on it. Don't run `npm install`, edit `.env`, start the application to see whether it
  starts, or write scripts; when something in the environment is wrong, run `mde prepare` again, or record a Finding.
- **Logins it prepares:** users are the store's documents, linked to the records that are people; sessions are
  signed tokens, stored nowhere. A seed with logins needs a user who is no record (`$users`) to administer them.

### Tests through the API, against the running application  `[feature: mdex-tests]`

- **Where:** `app/tests/*.test.ts`, run by `node --test` against the running application at `MDE_APP_URL`.
  `npm run verify` starts it, then runs them; `mde:test` (`mdex-app test`) runs them against it running, which is
  what `mde verify` calls: **start it first** (`npm start`), since `mde verify` starts nothing.
- **What to prove:**
  - **each use case:** its main flow walked through the API, as its roles would, in one test named with the use case's
    tag (`@<use-case>`) and each operation it performs (`@<entity>.<operation>`);
  - **each business rule:** one change it accepts and one it refuses, the refusal's `rule` being the rule's id, the test
    named with `@rule:<id>` (and `@refusal` for the refused one);
  - **each operation:** a role that may run it, and one that may not (`403`);
  - **each custom operation and code rule** an Entity Class holds.
- **Who is calling:** with `AUTH_MODE=none`, the `x-role` header; with logins, `POST /api/__mde/session { "role" }`
  gives a token to send as `Authorization: Bearer`.
- **A refusal** is `{ code, message, rule? }` with its status: `400`, `401`, `403`, `404`, `409`, `422`.
- **Tags in the test's name** are what `mde verify` counts: `test("@assign-employee-to-project @assignment.create …", …)`.
- **Never** change a test to make a run pass.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/mdex.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
