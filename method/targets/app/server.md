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

## Evidence

The rows of the Evidence Package this Target owns: what `mde verify` measures and reports for it, each by its id. Tools take a row's title and what it proves from here.

| Row | Title | Proves | Needs |
|---|---|---|---|
| reuse | Reuse | Code is not repeated: duplication stays under the threshold. | — |
| slices-and-layers | Slices and layers | Each capability has its own source folder, and data access is only in the data layer, never in a route. | — |
| logging | Logging | One shared logger, no console output elsewhere, and request lines carrying correlationId and principalId. | — |
| live-slices | Live slices | The API suite's captured server log shows the requests its scenarios made, each with a correlation id. | — |
| stack-conformance | Stack conformance | The application's dependencies are the declared stack's. | — |
| no-placeholders | No placeholders | No TODO, FIXME, or "not implemented" is left in shipped source. | — |
| operation-markers | Operation markers | With traceability on, every entity operation is marked at its route, service, and repository. | — |

## Composed behavior

### Conformance  `[feature: architecture-conformance]`

The backend follows the resolved architecture: its layers, dependency direction, boundaries, and cross-cutting mechanisms. A deviation is either fixed or recorded as an explicit exception in the architecture's Specs.

### Boundary validation  `[feature: boundary-validation]`

Validation happens where inputs cross into the system, at the API and UI boundaries and at important business-rule boundaries: explicit, consistent, deterministic, and testable, never scattered or skipped.

### Capability vertical slices (source)  `[feature: capability-vertical-slices]`

- Each capability of the requirements has a folder, namespace, or module named for it that holds or leads to its code ([contract, item 1](../../architecture/overview.md#1-each-capabilitys-code-can-be-found)); how the layers sit inside or across capabilities is the architecture's, in the stack's idiom. Data access is in the data layer the architecture names, never in a route or a page.
- What several capabilities share is its own module, a compile-time boundary where the stack has one (a .NET project, a Rust crate, a workspace package): it never depends on a capability.
- A capability reaches another only through that capability's service or published interface, never its data access or internals.

Drive the running application and read its log: a mutation is visible through a separate read, and the log shows the request reach the database. A capability whose code is a pass-through, or returns canned rows, is hollow, however complete its files look.

### Engineering for reuse  `[feature: engineering-for-reuse]`

- **The model is typed code, declared once**, in the stack's own terms (a C# entity and its EF configuration, a Rust struct and its entity): attributes and types, relationships, states and transitions, storage names. Validation, DTOs and queries use it; nothing restates its fields.
- **The Specs are not a runtime input.** Outside the MDE runtime, the application never reads `specs/` (or a copy of the design) while it runs, and never holds records as untyped dictionaries where the model gives a type: that would be a second MDE runtime, written again in the application.
- **Typed boundaries.** Each operation's request and response is a type, generated from its inputs and outputs in the design; routes and services take and return these types, and the API contract (OpenAPI) is produced from them.
- **Rules on the domain.** A rule or transition of one entity is a method of that entity (beside its generated declaration: a C# partial class, a Rust `impl` in its own file); a rule spanning entities is a small named unit. Services load, call the domain, and store. Each rule is unit-tested without the database.
- **Each Feature implemented once**, where the stack does not provide it: one shared implementation every object applying it calls, or, for a rule of the code, a convention its Check enforces; the architecture says where. A second implementation of a Feature is a defect, and so is a working pattern copied into another file.
- **Idiomatic code on mature libraries.** What a developer who knows the stack but not MDE can read and change; per-entity code only for a business rule, a decision, or a justified override.

### Logging  `[feature: logging]`

- One structured logger, used everywhere; one line as each request enters and one as it completes with its outcome; every caught error logged where it is handled, never swallowed.
- Every line written while serving a request carries `correlationId`, `principalId`, and `level` ([contract, item 7](../../architecture/overview.md#7-one-request-context-in-the-logs)); the destination is `LOG_PATH` (default `logs/app.log`, git-ignored) and stdout, the level `LOG_LEVEL`; authorization headers, passwords and tokens are redacted.

### Source traceability  `[feature: source-trace-header]`

Each entity operation (create, read, update, delete, and lifecycle) a slice implements is marked with the inline `// MDE: <entity>.<op>` marker at its route handler, its service method, and its repository method, and other important enforcement points reference the specification they realize. The markers are what the [Coverage](../../metamodel/evidence/coverage.md) matrix is derived from; an operation with a marked route but an unmarked or missing service or repository method is a layering gap. A marker helps discovery but is not proof that the behavior works.

### Stack-conformant source  `[feature: stack-conformant-source]`

- Source follows the declared stack and project conventions, with one consistent error and logging pattern. Placeholder code is allowed only when clearly marked and confirmed or deferred, never silently.

### Thin routes, fat services  `[feature: thin-routes-fat-services]`

- Routes and controllers stay thin. Business logic lives in services, use cases, or the domain, never in route bodies or UI handlers; data access lives in repositories or adapters, never in pages or route bodies.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/server.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
