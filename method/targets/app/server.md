---
type: target
id: server
title: Server
---

# Server

What good server-side source looks like, and how to check it: its layout, configuration, operations, logging, and how it is served. It realizes the chosen [architecture](../../architecture/overview.md) (slices, layering, request context) with the selected stack.

## Applies when

- the work creates or changes server-side source;
- the work changes configuration, the start or health contract, the operations map, logging, or how the application is served.

## Governs

Server-side source and its runtime contract: scripts, configuration, start and health, logging, and the base path it is served under.

## Outputs

| Output | Where | When |
|---|---|---|
| Capability slices | one per capability, as the stack lays it out; shared code in a shared module | per implemented capability |
| Runtime scripts | `package.json` at the project or App area root (or the stack's equivalent) | always |
| Configuration contract | the technology Specs, plus `.env.example` (or equivalent) | always |
| Operations map | the technology Specs | always |

## Rules

### Layout

- When the application is organized by capability, source is organized by capability slice, each slice's UI, route, service, and repository code together, with cross-cutting code (database pool, configuration, identity, access, errors) in a shared module, never duplicated per slice.
- Within a server slice, each layer is its own module: types and contracts, repository (all data access; queries live there and nowhere else), service (business behavior, no queries), routes (thin wiring that delegates to the service). A slice with routes or a service but no repository, or several layers in one module, is drift.
- Routes and controllers stay thin. Business logic lives in services, use cases, or the domain, never in route bodies or UI handlers; data access lives in repositories or adapters, never in pages or route bodies.
- Source follows the declared stack and project conventions, with one consistent error and logging pattern. Placeholder code is allowed only when clearly marked and confirmed or deferred, never silently.

### Source trace

Each entity operation (create, read, update, delete, and lifecycle) a slice implements is marked with the inline `// MDE: <entity>.<op>` marker at its route handler, its service method, and its repository method, and other important enforcement points reference the specification they realize. The markers are what the [Code Coverage](../../metamodel/evidence/code-coverage.md) matrix is derived from; an operation with a marked route but an unmarked or missing service or repository method is a layering gap. A marker helps discovery but is not proof that the behavior works.

### Boundary validation

Validation happens where inputs cross into the system, at the API and UI boundaries and at important business-rule boundaries: explicit, consistent, deterministic, and testable, never scattered or skipped.

### Runtime scripts and operations

The application declares its operations as scripts named by role, which callers, including `mde verify` and the Workbench, invoke by role and never by the tools behind them:

| Script | Does | Succeeds when |
|---|---|---|
| `mde:install` | install every dependency | exit 0 |
| `mde:build` | typecheck and build every tier | exit 0 |
| `mde:test` | run the full test suite (starts nothing; the application is already running if tests need it) | exit 0 |
| `mde:start` | start every tier on its configured ports | the application answers its health check |
| `mde:health` | check that the running application identifies itself and its dependencies | reports healthy |

- A stack without npm declares equivalent commands with the same roles. Declare only roles that really work: a script that does nothing and exits 0 is a defect, and an unsupported operation is visible, not a successful no-op.
- Map every applicable operation (install, start, stop, build, test, health, and where relevant migrate, seed, schema inspection) to its exact command in the technology Specs, reachable from the project entry point. Commands report failure truthfully. Destructive resets are distinct from ordinary startup and scoped safely.

### Start and health

One documented invocation starts every component the scoped application needs; configuration decides ports and addresses. A busy port is handled by checking ownership, never by blindly killing an unrelated process. The health or status endpoint identifies the expected application and reports failing dependencies.

### Configuration

- Required values, defaults, secret sources, and validation are recorded in the technology Specs. Environment variables, configuration files, or managed configuration are all valid; `.env` is an option, not a universal production requirement. Use the databases and services actually selected.
- Bind addresses, ports, and external URLs come from configuration; missing required configuration is reported clearly.
- Secrets never appear in source, browser payloads, or logs. The browser receives only browser-safe configuration; privileged credentials stay on the server.

### Logging

- One structured logger, constructed once and shared; never raw `console.*` or `print`, never configured per module. Consistent levels: error, warn, info, debug. Logging is operational; it is not business audit history.
- Must log: one line as each request enters and one as it completes (with its outcome), and every caught error where it is handled, never swallowed. Good practice: transaction commit or rollback, significant business operations at info, database calls only at debug. Enough to trace a request end to end and diagnose a failure, without per-row noise or the same event logged at several layers.
- Every line written while serving a request carries `correlationId`, `principalId`, and `level`, taken from the [request context](../../architecture/overview.md#13-cross-cutting-concerns); logging stamps the context, it never builds it.
- The destination comes from configuration (`LOG_PATH`, level from `LOG_LEVEL`), defaulting to `logs/app.log` (created if absent, git-ignored) and always mirrored to stdout, so a test run can capture the application's log to a known file. The redaction list covers authorization headers, passwords, and tokens.

### Serving under a base path

Every web and API surface runs under a configurable base-path folder (for example `/<app>/` and `/<app>/api/`), never assuming it owns the server root. The same model is used in development (behind the Workbench's reverse proxy) and in production (behind the production reverse proxy), so a base-path bug shows up locally.

- The web application derives the base path from configuration and applies it wherever a URL is formed: the bundler's base (assets), the router's basename (client routes), and the API base.
- The API base is same-origin and folder-relative (`<base>/api/…`), never an absolute host such as `http://localhost:3001`: a cross-origin call works only in a standalone tab, breaks as soon as the application is framed or proxied, and forces CORS.
- Bundler environment variables live where the bundler reads them (its root or env directory). A required base never falls back silently to an empty string, which would turn the API base into a root-relative path hitting the proxy instead of the application.
- The API mounts under a configurable path prefix, with cookies, CORS, and redirects path-aware. It does not rely on CORS to work; where cross-origin access is genuinely needed, the allow-list comes from configuration, never a literal naming only the standalone development port.

### Proving it is real

Drive the running application and read its own log. For each capability's operations, call the endpoint and verify the effect independently: a mutation must be visible through a separate read, and the server log must show the request reach route, service, repository, and a real query. A slice whose service or repository is a pass-through, whose repository returns hard-coded rows, or whose route serves canned data is hollow, however complete its files look.

## Checks

- Is source organized by capability slice, with shared code factored out, one module per layer, thin routes, logic in services, and data access only in repositories?
- Does every implemented entity operation carry the `// MDE: <entity>.<op>` marker at its route, service, and repository?
- Is validation explicit and deterministic at the API, UI, and business-rule boundaries?
- Are the runtime scripts declared by role, each doing what it says, with unsupported ones visible? Is every applicable operation mapped to its command, with destructive resets kept apart?
- Does one invocation start all components, does health identify the application and its failing dependencies, and are busy ports handled without killing unrelated processes?
- Are required configuration values documented and validated, and are secrets kept out of source, browser payloads, and logs?
- Is there one shared structured logger, logging every request boundary and every caught error, with `correlationId` and `principalId` on request lines and a configurable destination?
- Do the web application and API run under a configurable base path, with a same-origin, folder-relative API base, no silent empty fallback, and no hard-coded CORS origin, working the same behind the development proxy and in production?
- Is every slice live: mutations persist and the log shows the full route-to-query path?
