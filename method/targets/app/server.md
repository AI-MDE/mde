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

## Features

Compiled from the Features that impact this Target (`impacts: [server]`). Apply each one's *Impact on server* section and its Checks to the outputs in scope.

- [Application configuration contract](../../features/server/env-contract.md): Make application configuration explicit, discoverable and appropriate to the selected runtime.
- [Application start and health contract](../../features/server/app-start-contract.md): Start the required application components predictably and identify the result without disturbing unrelated processes.
- [Audit history](../../features/persistence/audit-history.md): When the business needs to know **who changed what, when** (and optionally the before/after), the entity carries audit fields and/or a history trail — deliberately, per the design, not as an accidental side effect.
- [Authentication](../../features/architecture/authentication.md): Establish and maintain the identity of the acting user when authentication is required.
- [Boundary validation](../../features/server/boundary-validation.md): Validation happens where inputs cross into the system — API/UI boundaries and important business-rule boundaries — not scattered or skipped.
- [Capability vertical slices (source)](../../features/server/capability-vertical-slices.md): When the app is capability-based, source is organized by capability/vertical slice — matching the architecture's slices.
- [Cross-cutting concerns](../../features/architecture/cross-cutting-concerns.md): Make validation, auth, logging, errors, and transactions **explicit** in the architecture rather than scattered ad hoc.
- [Dependency resolution (static)](../../features/testing/dependency-resolution.md): Every `import`/`require` in generated source resolves to a **declared** dependency — using a package not in the scoped output/evidence inventory is a failure, even if the file `--check`s clean.
- [Dev environment setup (install-dev)](../../features/server/install-dev.md): A generated app can bring its **development environment** up from nothing by a single documented script — so a new machine (or a verification run) goes from clone to a working, testable app without undocumented manual steps.
- [Discoverable application operations](../../features/server/standard-root-operations.md): Let users and automation invoke relevant build, execution and verification functions through a documented operations map.
- [Layering and boundaries](../../features/architecture/layering-boundaries.md): Keep capability internals private and concerns layered, so cross-capability coupling only happens through APIs/interfaces.
- [Logging](../../features/server/logging.md): Logging is an **explicit, consistent** cross-cutting concern — a single structured mechanism used the same way everywhere — not `console.log` scattered ad hoc or invented per module.
- [Optimistic locking](../../features/persistence/optimistic-locking.md): Concurrent updates to the same record must not silently overwrite each other.
- [Related-entity display (Display Label)](../../features/web-ui/reference-display.md): When a page shows **or captures** a **related entity** — the employee on an assignment, the customer on an order, the reviewer on a performance review — it uses that entity's **Display Label**, the human-readable label, not the raw technical `id` and not (by default) the Business Key.
- [Repository pattern](../../features/architecture/repository-pattern.md): Persistence is reached through **repositories** — a per-capability data-access boundary — so domain/service code never issues raw queries or depends on the driver.
- [Request context propagation](../../features/architecture/context-propagation.md): A request carries a **single request context** — established once at the boundary and **threaded down** through service and repository layers — so every layer serving that request sees the same identity, correlation, and transaction.
- [Runtime automation integration](../../features/server/app-runtime-scripts.md): Provide automation adapters compatible with the application tooling and selected MDE/Workbench integration.
- [Source traceability](../../features/server/source-trace-header.md): Connect implementation artifacts and important enforcement points to the knowledge they realize.
- [Stack-conformant source](../../features/server/stack-conformant-source.md): Generated source follows the declared stack and project conventions, with consistent error and logging patterns — not ad hoc per file.
- [Thin routes, fat services](../../features/server/thin-routes-fat-services.md): Keep business behavior in services/use-cases and data access in repositories — routes and UI handlers stay thin.
- [Transaction boundaries](../../features/architecture/transaction-boundaries.md): A use case that performs multiple writes either commits **all** of them or **none** — the transaction boundary is explicit and owned by one layer, not scattered across repositories.
- [User identity context](../../features/architecture/user-identity.md): The acting user's identity — id, roles, and tenant — is a **single context object** built once at the request boundary and **passed down through the layers**, so every layer reads the same principal rather than re-deriving it or pulling it from globals.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
