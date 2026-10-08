---
type: target
id: server
title: Server
applies_when:
  - the work creates or changes server-side source
  - the work changes configuration, the start or health contract, the operations map, logging, or how the application is served
stage: backend
needs:
  - backend
---

# Server

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What good server-side source looks like, and how to check it: its layout, configuration, operations, logging, and how it is served. It realizes the chosen [architecture](../../architecture/overview.md) (slices, layering, request context) with the selected stack.

It governs: Server-side source and its runtime contract: scripts, configuration, start and health, logging, and the base path it is served under.

## Outputs

| Output | Where | When |
|---|---|---|
| Capability slices | one per capability, as the stack lays it out; shared code in a shared module | per implemented capability |
| Runtime scripts | `package.json` at the project or App area root (or the stack's equivalent) | always |
| Configuration contract | the technology Specs, plus `.env.example` (or equivalent) | always |
| Operations map | the technology Specs | always |

## Composed behavior

### Runtime automation integration  `[feature: app-runtime-scripts]`

The application declares its operations as scripts named by role, which callers, including `mde verify` and the Workbench, invoke by role and never by the tools behind them:

| Script | Does | Succeeds when |
|---|---|---|
| `mde:install` | install every dependency | exit 0 |
| `mde:build` | typecheck and build every tier, and say what it built in `evidence/tests/raw/build.json`: `{ "parts": [{ "name": "backend", "output": "app/backend/dist", "files": 64 }] }` | exit 0 |
| `mde:test` | run the full test suite (starts nothing; the application is already running if tests need it), each suite leaving its raw results in `evidence/tests/raw/<suite>.json` (Cucumber, Playwright or Vitest JSON) | exit 0 |
| `mde:start` | stop the application's own previous run, if any, then start every tier on its configured ports | the application answers its health check |
| `mde:health` | check that the running application identifies itself and its dependencies | reports healthy |

- A stack without npm declares equivalent commands with the same roles. Declare only roles that really work: a script that does nothing and exits 0 is a defect, and an unsupported operation is visible, not a successful no-op.

### Application start and health contract  `[feature: app-start-contract]`

One documented invocation starts every component the scoped application needs, first bringing up what the application owns (its database, created when missing, migrated, and seeded); configuration decides ports and addresses.

- **Starting again restarts.** `mde:start` first stops the application's own run, if one is still going (a previous start that was never stopped, or left behind), then starts afresh, so starting is always safe to repeat. It knows its own run by what it recorded when it started: the process id of each tier it started, kept in the App area (for example `app/logs/run.json`), and checked still to be that same process (its command line names this application's folder) before it is stopped. Stopping ends each tier's whole process tree, and the database only when this application started it.
- **Anything else on a port is an error.** A port held by a process that is not this application's own recorded run is reported (the port, and the process holding it) and left alone; `mde:start` never kills a process it did not start. The health or status endpoint identifies the expected application and reports failing dependencies.

### Base-path routing — one model for dev and Apache deploy  `[feature: base-path-routing]`

Every web and API surface runs under a configurable base-path folder (for example `/<app>/` and `/<app>/api/`), never assuming it owns the server root. The same model is used in development (behind the Workbench's reverse proxy) and in production (behind the production reverse proxy), so a base-path bug shows up locally.

- The web application derives the base path from configuration and applies it wherever a URL is formed: the bundler's base (assets), the router's basename (client routes), and the API base.
- The API base is same-origin and folder-relative (`<base>/api/…`), never an absolute host such as `http://localhost:3001`: a cross-origin call works only in a standalone tab, breaks as soon as the application is framed or proxied, and forces CORS.
- Bundler environment variables live where the bundler reads them (its root or env directory). A required base never falls back silently to an empty string, which would turn the API base into a root-relative path hitting the proxy instead of the application.
- The API mounts under a configurable path prefix, with cookies, CORS, and redirects path-aware. It does not rely on CORS to work; where cross-origin access is genuinely needed, the allow-list comes from configuration, never a literal naming only the standalone development port.

### Boundary validation  `[feature: boundary-validation]`

Validation happens where inputs cross into the system, at the API and UI boundaries and at important business-rule boundaries: explicit, consistent, deterministic, and testable, never scattered or skipped.

### Capability vertical slices (source)  `[feature: capability-vertical-slices]`

- When the application is organized by capability, source is organized by capability slice, each slice's UI, route, service, and repository code together, with cross-cutting code (database pool, configuration, identity, access, errors) in a shared module, never duplicated per slice.
- Within a server slice, each layer is its own module: types and contracts, repository (all data access; queries live there and nowhere else), service (business behavior, no queries), routes (thin wiring that delegates to the service). A slice with routes or a service but no repository, or several layers in one module, is drift.

Drive the running application and read its own log. For each capability's operations, call the endpoint and verify the effect independently: a mutation must be visible through a separate read, and the server log must show the request reach route, service, repository, and a real query. A slice whose service or repository is a pass-through, whose repository returns hard-coded rows, or whose route serves canned data is hollow, however complete its files look.

### Engineering for reuse  `[feature: engineering-for-reuse]`

- Declare each entity's model once: its attributes and types, relationships, states and transitions, and storage names, derived from its spec and its capability design. Validation, DTOs, query column lists, and API types use it; never restate an entity's fields elsewhere.
- Serve the common path generically, once: listing with paging and scope, reading, creating, patching, deleting, transitions, error mapping, and authorization, driven by the model and the Features the design applies. Per-entity code is only a guard rule, a decision, or a justified override through a clean per-operation hook.
- Build on mature libraries for routing, injection, SQL, and validation; write only the thin layer that maps the application's model and Features onto them.
- Never copy a working pattern into another file: extract it, or use the Feature that names it.

### Application configuration contract  `[feature: env-contract]`

- Required values, defaults, secret sources, and validation are recorded in the technology Specs. Environment variables, configuration files, or managed configuration are all valid; `.env` is an option, not a universal production requirement. Use the databases and services actually selected.
- Bind addresses, ports, and external URLs come from configuration; missing required configuration is reported clearly.
- **Every port is set in one place: the `.env` at the project root**, next to `mde.json`, with `.env.example` committed listing each one with its default (`.env` itself is not committed). That covers each port the application listens on or connects to (`WEB_PORT` for the pages' server, `API_PORT` for the API, the database's, in `DB_PORT` or its connection URL) and the Workbench's own (`MDE_WORKBENCH_PORT`). Source, scripts, and tool configuration (a Vite config, a proxy target, a container file, `package.json`'s `"mde": { "url" }`, which may say `http://localhost:${WEB_PORT}`) read these and never hard-code a port, and an address one tier uses to reach another is built from them (a proxy target `http://localhost:${API_PORT}`). A tier in its own folder loads the project-root `.env` (a Vite app sets `envDir` to it), not a `.env` of its own. A server whose port is busy fails with that error; it never moves to another port (a Vite app sets `strictPort`), so the address the Workbench opens is the one the server runs on. In production the same names come from whatever configuration the deployment provides.
- **Where the pages get their data is set in `.env` too, spelled out:** `SERVER_SOURCE=api` (the application's own backend) or `SERVER_SOURCE=runtime` (the MDE runtime, for a prototype only), and `API_BASE` (the backend's path prefix, such as `/api`, proxied to `API_PORT`). The frontend reads its data only through `API_BASE`. Once the application has its own backend, `SERVER_SOURCE` is `api`, and no frontend code calls the MDE runtime (`/data/…`, `/model`, the Workbench's port): `mde verify` fails the Server source row otherwise.
- Secrets never appear in source, browser payloads, or logs. The browser receives only browser-safe configuration; privileged credentials stay on the server.

### Logging  `[feature: logging]`

- One structured logger, constructed once and shared; never raw `console.*` or `print`, never configured per module. Consistent levels: error, warn, info, debug. Logging is operational; it is not business audit history.
- Must log: one line as each request enters and one as it completes (with its outcome), and every caught error where it is handled, never swallowed. Good practice: transaction commit or rollback, significant business operations at info, database calls only at debug. Enough to trace a request end to end and diagnose a failure, without per-row noise or the same event logged at several layers.
- Every line written while serving a request carries `correlationId`, `principalId`, and `level`, taken from the [request context](../../architecture/overview.md#13-cross-cutting-concerns); logging stamps the context, it never builds it.
- The destination comes from configuration (`LOG_PATH`, level from `LOG_LEVEL`), defaulting to `logs/app.log` (created if absent, git-ignored) and always mirrored to stdout, so a test run can capture the application's log to a known file. The redaction list covers authorization headers, passwords, and tokens.

### Source traceability  `[feature: source-trace-header]`

Each entity operation (create, read, update, delete, and lifecycle) a slice implements is marked with the inline `// MDE: <entity>.<op>` marker at its route handler, its service method, and its repository method, and other important enforcement points reference the specification they realize. The markers are what the [Coverage](../../metamodel/evidence/coverage.md) matrix is derived from; an operation with a marked route but an unmarked or missing service or repository method is a layering gap. A marker helps discovery but is not proof that the behavior works.

### Stack-conformant source  `[feature: stack-conformant-source]`

- Source follows the declared stack and project conventions, with one consistent error and logging pattern. Placeholder code is allowed only when clearly marked and confirmed or deferred, never silently.

### Discoverable application operations  `[feature: standard-root-operations]`

- Map every applicable operation (install, start, stop, build, test, health, and where relevant migrate, seed, schema inspection) to its exact command in the technology Specs, reachable from the project entry point. Commands report failure truthfully. Destructive resets are distinct from ordinary startup and scoped safely.

### Thin routes, fat services  `[feature: thin-routes-fat-services]`

- Routes and controllers stay thin. Business logic lives in services, use cases, or the domain, never in route bodies or UI handlers; data access lives in repositories or adapters, never in pages or route bodies.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/server.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
