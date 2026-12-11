---
type: design
title: MDX backend — the Method's Features it covers
status: draft
date: 2026-12-10
---

# MDX backend: the Method's Features it covers

**MDX** is the MDE runtime framework (`mdex`, branch `framework-first`). This page covers only its backend,
`@omnibuilder/runtime`, the part that serves the API. The UI (**MDEX UI**: the pages, the page set, `@omnibuilder/pages`) is
out of scope here.

The question: of the build Features in `method/features/`, which does the backend make true for every application
without the agent doing anything, which does it do in part, which could it do but doesn't yet, and which aren't
backend code at all.

**How this was judged:** by reading the MDX source (engine, store, events, testing, runner), 2026-12-10. Nothing
was run. Each row names what does it, so it can be checked. It's a first pass: correct a row when the code says
otherwise.

## The backend: what it is built on

- **Node.js and TypeScript, no web framework.** The HTTP server is Node's own `http` (`src/http/HttpApi.ts`), with
  its own routing for the data API, `/meta`, events and `/health`.
- **Its own container** (`src/app/Application.ts`, `c.provide(Component.…)`): each component can be replaced.
- **The model** is loaded from the specs at start (the capability designs, else the requirements) and validated
  against MDX's own JSON schemas.
- **The engine** runs operations, transitions, rules and authorization, in one transaction per operation.
- **The store:** a JSON file by default (prototypes), or **PostgreSQL, relational**: one table per entity, a column
  per attribute, named by the design (`storage.table`, each attribute's `column`; else snake case, `Employee` →
  `employees`). The database's unique and foreign-key violations come back as 409. The store creates no entity
  table: the application's migrations do. Only MDX's own data is `jsonb`: the audit history (`mde_history`, a
  snapshot of the record per change) and the users (`mde_documents`).
- **Logins** come from `@omnibuilder/auth` and **help** from `@omnibuilder/help`. Each has an optional Nest adapter; the
  runtime uses neither.
- **The seam to cut for the UI split:** `HttpApi` also serves the pages (`PageServer`) on the same port.

## Summary

77 of the 149 build Features touch the backend, across 12 Targets.

| | Count | Meaning |
|---|---|---|
| **Done** | ~33 | True for every application on MDX; the agent does nothing for it |
| **Partly** | ~14 | MDX does the core; a named piece is missing |
| **Gap** | ~8 | MDX could do it, and doesn't yet |
| **Not backend** | ~22 | A design document, a Method check, evidence, or the front end: the agent's or the tools' job |

**Optional Features** (`method/optional-features/`): 15 of 40 are realized in `src/features/FeatureRegistry.ts`
(5 with their own code, 10 by the engine). About 6 more are built but aren't in the registry, so `/meta` reports
them as not realized: `comments`, `work-items`, `assignment` (`src/work/`), `outbox`, `inbox` (`src/events/`),
`search`, and `online-help` (`@omnibuilder/help`). The registry and §8 of `runtime-application-architecture.md` need
bringing in line with the code.

## By Feature

### api (7)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| business-rule-responses | Done | Refusals are `{ code, message, rule? }`, naming the rule |
| status-code-discipline | Done | 400, 401, 403, 404, 409, 422, the same for every entity |
| request-response-validation | Done | The runtime's JSON Schema validation, deterministic |
| endpoint-contracts | Done | Derived from the model; nothing written by hand |
| openapi-contract | Done | `src/meta/OpenApiDocument.ts`, served by `/meta` |
| capability-api-boundary | Partly | Routes are per entity, not grouped per capability |
| api-checks | Not backend | Method checks |

### server (8)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| engineering-for-reuse | Done | The point of MDX: code grows with the business, not with the number of entities |
| thin-routes-fat-services | Done | Generic routes; behaviour in the engine and the Entity Classes |
| stack-conformant-source | Done | Only Entity Classes are written, on MDX's base classes |
| architecture-conformance | Done | By construction |
| logging | Done | `ctx.log`, tagged with the correlation id and the principal; `MDE_LOG_LEVEL` (error, warn, info, debug), `app/logs/runtime.log`. The correlation id is the server's own per request: not taken from the client nor returned (roadmap: end to end) |
| boundary-validation | Done | JSON Schema at the API; rules in the engine |
| capability-vertical-slices | Partly | Specs are per capability; the application's own code has no capability folders enforced |
| source-trace-header | Not backend | Applies only to the Entity Classes the agent writes |

### run-app (5)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| app-runtime-scripts | Done | `mdex-app` start, status, stop, restart, build, test, verify |
| app-start-contract | Done | `AppRunner`: started, identified, health checked, others left alone |
| standard-root-operations | Done | The five `mde:` script roles |
| build-and-regression | Done | `mdex-app build`, `mdex-app test` |
| base-path-routing | Partly | A base path exists in the test runner, not in the server |

### dev-setup (3)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| env-contract | Done | `.env` written by `mde prepare`, from `.env.example` and the design |
| install-dev | Done | `mde prepare`: install, smoke, persistence, port, dry run |
| dev-setup-readiness-logs | Partly | `evidence/prepare/prepare.json`, not the Feature's named logs (`env-check.log`, `db-connect.log`) |

### persistence-design (5)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| audit-history | Done | `AuditFeature`; history in `mde_history` |
| optimistic-locking | Done | `OptimisticConcurrencyFeature`; a stale write is 409 |
| schema-from-entities | Partly | Tables and columns follow the design's names; the tables themselves are created by migrations the agent writes |
| storage-view-model | Not backend | Moot on a JSON-document store |
| persistence-design-rules | Not backend | A design rule |

### persistence (6)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| runnable-migrate-seed | Partly | The application's migrations and seed, run by its scripts; MDX generates neither |
| constraints-and-keys | Partly | The engine enforces them, and maps the database's unique and foreign-key violations to 409; the constraints exist only if the agent's migrations declare them |
| persistence-integration-test | Partly | The Postgres store exists; a suite run against a real database isn't required |
| versioned-migrations | Agent's job | **Decided 2026-12-10: the agent writes the migrations**, from the design and the difference since the last one, including the data steps a change needs. A design attribute with no column is not stored (a warning in the log), so `mde verify` should catch a migration that falls behind the design |
| meaningful-seed-data | Not backend | The agent writes `seed.json`; MDX loads it |
| persistence-checks | Not backend | Method checks |

### integration (10)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| idempotency-and-retries | Done | Consumers and the outbox (`src/events/`): idempotent delivery |
| secrets-and-timeouts | Partly | Timeouts in the dispatcher and the webhook consumer; no secrets port |
| reconciliation-path | Partly | `DeliveryGiveUp` records failed deliveries; no way to reconcile them |
| adapter-isolation | Partly | MDX's container already has ports and adapters (`Container.install`: a plugin provides a capability, chosen by `MDE_ADAPTERS`), and an application adds its own routes (`AppRoutes`). Missing: an Entity Class reaching an application's own adapter through `ctx`, and the Method saying how to write one |
| compatibility-versioning | **Gap** | No API or event contract versioning |
| data-conversion | **Gap** | No import path into the governed model beyond the seed |
| integration-spec | Not backend | A design document |
| ownership-and-mapping | Not backend | A design document |
| contract-and-failure-tests | Not backend | The application's tests |
| integration-checks | Not backend | Method checks |

### testing (14)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| gherkin-traceability | Done | `src/testing/gherkin.ts` |
| readable-test-data | Done | Steps implemented once, for every entity |
| use-case-step-adapter | Done | `src/testing/runner.ts` runs scenarios through the API |
| captured-command-output | Done | Logs and JUnit XML under `evidence/tests/` |
| testing-running-the-tests | Done | `mdex-app test` |
| test-correlation-id | Partly | The correlation id from request to event, made by the server; a test (or a page) can't send its own and follow it (roadmap: end to end) |
| coverage-threshold | Partly | `src/testing/coverage.ts` measures; no adopted threshold enforced |
| use-case-execution-report | Partly | Results are recorded; no expected-against-observed report |
| test-scenarios | Not backend | The agent writes them (and see the open question on which) |
| test-style-by-layer | Not backend | The agent's |
| static-vs-executable-classification | Not backend | The Method's |
| end-to-end-tests | Not backend | Front end |
| ui-screenshots | Not backend | Front end |
| required-operation-ui-coverage | Not backend | Front end |

### application-design (9)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| complete-design-json | Done | MDX loads the capability designs as its model |
| design-in-catalog-terms | Done | MDX realizes the catalog's Features by id |
| application-design-aspect-realization | Partly | 15 of the 40 optional Features (above) |
| capability-design-index, policy-stays-in-requirements, use-case-realization, verifying-requirements-and-design, what-design-does, traceability-to-business-specs | Not backend | Design-document rules: the agent's |

### api-design (1)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| api-design-rules | Done | "No endpoint table": MDX derives the endpoints |

### deployment (5)

| Feature | Status | What does it, or what's missing |
|---|---|---|
| production-runtime | Partly | `NODE_ENV`, health, logins; no documented production profile |
| containerization | **Gap** | No container recipe |
| cloud-deployment, orchestration, apache-folder-deploy | **Gap** | None, and each applies only when chosen |

### evidence (4)

All four (code-coverage-matrix, evidence-architecture-audit, evidence-attachment, evidence-test-coverage) are the
Method's and the tools', not backend code.

## The gaps, by weight

**Ralph's reading (2026-12-10): no serious gaps; the runtime is in good shape.** Two additions, on the roadmap:
the **correlation id end to end** (from the client through every tier, returned to it), and **monitoring**
(transactions through the tiers, live in the Workbench, on OpenTelemetry). Use cases are a topic of their own.


1. ~~Migrations generated from the design~~: **decided 2026-12-10, the agent writes them.** It reads the design difference anyway, and the cost is small; a generator isn't worth building now. What MDX should still give: a check that every design attribute has its column, so a migration left behind is found.
2. **Persistence per stack:** a JSON stack and a PostgreSQL stack, each whole; on PostgreSQL the users
   relational, the history and events rows with their whole record or message in `jsonb`; the skeleton tested on
   both. Designed in [mdx-persistence-stacks](mdx-persistence-stacks.md).
3. **`ctx.service(name)`:** an Entity Class reaches an application's adapter (a mail service, another system's
   API) through its context, resolved from MDX's container. It closes the adapter gap and keeps Entity Classes
   free of any framework (below).
4. **Contract versioning** for the API and the business events.
5. ~~A container recipe~~: a Docker image for deployment; not needed until an application is deployed, and the
   Feature applies only when container deployment is chosen. Deferred.
6. **The optional Features registry** made true (the 6 built but unregistered), then the next ones the
   applications need.

## Nest: what it would bring, and how it would fit

### What Nest would help with

| Gap | What Nest brings |
|---|---|
| Adapter ports | Providers and injection tokens are ports and adapters: a capability injects an interface, and the module binds the adapter. `@nestjs/axios` with timeouts; `@nestjs/config` for secrets |
| Capability boundaries | One Nest module per capability, with its own routes and providers, and imports between modules as the only crossing |
| Migrations | Not Nest itself, but its ORM modules (TypeORM, MikroORM, Prisma, Knex) bring versioned migration runners. MDX's store is already relational; the migrations are the agent's (decided 2026-12-10), so Nest adds nothing here |
| Integration transports | `@nestjs/microservices` (Kafka, RabbitMQ, NATS) to deliver the outbox to a broker |
| Production | `@nestjs/terminus` health checks; a large, known operations footprint |
| Testing | `@nestjs/testing` replaces providers (an adapter for a fake) per test |
| Familiarity | Teams and agents know Nest; the `nest-carbon` stack already generates Nest applications |

What Nest doesn't bring: the model-driven part. MDX's routes, validation, OpenAPI and rules come from the model at
run time; Nest's come from decorated classes written by hand. Nest wouldn't replace the engine, only host it.

### Three ways to integrate

1. **Nest hosts MDX as a module** (recommended). MDX's core stays framework-free: model, engine, store, events.
   A thin package, `@omnibuilder/nest`, gives `MdxModule.forRoot({ specs })`, the same way `AuthModule.forRoot({ auth })`
   already does for logins (`packages/auth/src/nest/AuthModule.ts`):
   - the model loaded and the engine made at bootstrap, each a provider (`@Inject(MDX_ENGINE)`);
   - MDX's API mounted as middleware on Nest's HTTP adapter, so the generic routes, `/meta` and the refusals stay
     exactly as they are. `HttpApi` needs a public `handle(req, res)` for this (today `#serve` is private);
   - Entity Classes unchanged, reaching Nest's providers through `ctx.service` (below), never by injection;
   - the application's own Nest modules beside it, per capability, for the custom routes, adapters and
     integrations that the model can't describe.

   The runtime as it is today keeps working: the same core, started by its own `http` server.
2. **MDX on Nest, inside:** MDX's container replaced by Nest's DI and its routing by Nest controllers. One
   framework, but MDX becomes tied to Nest and loses its lightness, for the same result as (1).
3. **Side by side:** MDX on its port and a Nest service on another, the Nest service calling MDX's API. Simplest to
   start, but two processes, two sets of logins and two deployments for one application.

### Entity Classes and Nest: compatible, by one rule

An Entity Class is plain TypeScript: it extends `EntityClass`, imports only `@omnibuilder/runtime`, has no decorators,
is constructed by MDX (`constructor(engine, entity)`) and called by the engine with `ctx`. Under Nest (way 1) the
engine still constructs and calls it, so **every Entity Class runs unchanged, with or without Nest.**

The one thing that would break it is Nest's constructor injection (`@Injectable`, `constructor(private mailer:
Mailer)`): decorators, a build step, and no longer runnable on plain MDX. So the rule, for the Method and the
agent:

- **An Entity Class imports only `@omnibuilder/runtime`, and reaches anything external through `ctx`:**
  `ctx.service<Mailer>("mailer")`. On plain MDX it resolves from MDX's container; under Nest, from Nest's. The
  agent writes the same code for both.
- **What would change shape under Nest** is only an application's own routes (`AppRoutes` handlers, such as
  hr-prototypex's `AssignmentRequestRoutes.ts`), which would become Nest controllers. Applications have little
  of it.

### What it would cost, and what it would save (2026-12-10)

| Cost | Size |
|---|---|
| `MdxModule.forRoot`, a public `HttpApi.handle`, the engine and store as providers, `AuthModule` wired in | Small to medium, like the existing `AuthModule` |
| **A build step:** Nest needs decorators and `reflect-metadata`; MDX runs TypeScript by Node's type stripping, which has no decorators. `mdex-app`, the starter and `mde prepare` change | Medium: the real friction |
| `ctx.service` resolving from Nest's container | Small, once `ctx.service` exists |
| `@nestjs/core`, `common`, `platform-express`, Express, `rxjs`, `reflect-metadata` | Tens of MB; a slower start |
| A second way of doing things: the Method telling the agent when a Nest module, when an Entity Class | Ongoing |
| The test matrix doubled: with and without Nest, on JSON and PostgreSQL | Ongoing |

| Saving | Worth now |
|---|---|
| Ports and adapters | Little: MDX's container has them (`Container.install`, `MDE_ADAPTERS`) |
| Custom routes | Little: `AppRoutes` |
| Capability modules | Some; the specs are already per capability |
| Brokers for the outbox (`@nestjs/microservices`) | Real, when an application needs one |
| Health checks, config, a known operations footprint | Moderate, when deploying |
| One backend technology with `nest-carbon` | Real if `nest-carbon` stays; nothing if it goes |
| Familiarity | Real, but on MDX little backend code is written |

### Decided (Ralph, 2026-12-10): stay light; Nest deferred

**MDX stays on plain Node for now.** Nest would mostly repeat what MDX's container and `AppRoutes` do, and bring
a build step and a second way of working to every application. **Nest stays an option for the framework:** way
1 (`@omnibuilder/nest`, Nest hosting MDX) remains the plan if it comes. Revisit when an application needs a message
broker or a production deployment, or if `nest-carbon` and MDX are to share one backend.

What is done now, so that later costs nothing:

- `ctx.service(name)` in MDX, for the adapter gap;
- the Method's rule for Entity Classes: only `@omnibuilder/runtime`, external services through `ctx`.

### Open decisions

- **Decided (2026-12-10): `@omnibuilder/nest` is not built now** (above). If it comes: a new stack
  (`mde-runtime-nest`), or the `mde-runtime` stack's host.
- **Decided (2026-12-10): the database is relational, never JSON documents.** The application's records already
  are; the users and the audit history move to tables too.
- **Decided (2026-12-10): the agent writes the migrations,** not a generator in MDX.
- How the `nest-carbon` stack (an agent-generated Nest application) and MDX-on-Nest relate: whether one replaces
  the other.
