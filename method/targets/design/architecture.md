---
type: target
id: architecture
title: Architecture
---

# Architecture

What a good application architecture specification looks like, and how to check that it, and the code, hold to it. Its shape is defined by the [Architecture](../../metamodel/architecture/README.md) concept; the architecture a project chooses, and its technology-independent rules, are in the Method's [`architecture/`](../../architecture/README.md); technology choices are in the [stacks](../../stacks/README.md).

## Applies when

- the work selects, resolves, or changes the application's architecture or technology stack;
- the work adds a component, layer, boundary, or cross-cutting mechanism;
- the work changes code in a way that could cross a boundary the architecture sets (checked here; the code itself is checked under the api, server, and persistence Targets).

## Governs

[Architecture](../../metamodel/architecture/README.md) specifications and the [Architecture Diagram](../../metamodel/architecture/architecture-diagram.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Architecture overview | `specs/architecture/overview.md` | always |
| Topic specifications | `specs/architecture/<topic>.md` | when a topic outgrows the overview |
| Targets in scope | in the overview | always |
| Architecture diagram | `docs/diagrams/architecture.md` | always |

## Features

Compiled from the Features that impact this Target (`impacts: [architecture]`). Apply each one's *Impact on architecture* section and its Checks to the outputs in scope.

- [Adapter isolation](../../features/integration/adapter-isolation.md): Capability code depends on an application-owned interface; a dedicated adapter owns the vendor contract — so vendor types never leak into domain code.
- [Authentication](../../features/architecture/authentication.md): Establish and maintain the identity of the acting user when authentication is required.
- [Business event recording](../../features/architecture/business-event-recording.md): One **canonical recorder** writes every accepted business event to one append-only **journal**, so a declared fact is recorded the same way wherever it is produced — and so there is one place evidence, audit, and the viewer can read it from.
- [Capability API boundary](../../features/api/capability-api-boundary.md): Each capability exposes its own API boundary when implemented; endpoints map to capability use cases, not random database operations.
- [Capability slices](../../features/architecture/capability-slices.md): Organize source by capability/vertical slice — each capability owns its layers, with shared modules factored out.
- [Capability vertical slices (source)](../../features/server/capability-vertical-slices.md): When the app is capability-based, source is organized by capability/vertical slice — matching the architecture's slices.
- [Consistent access enforcement](../../features/architecture/shared-access-enforcer.md): Enforce declared permissions consistently across application entry points.
- [Cross-cutting concerns](../../features/architecture/cross-cutting-concerns.md): Make validation, auth, logging, errors, and transactions **explicit** in the architecture rather than scattered ad hoc.
- [Governed data conversion](../../features/integration/data-conversion.md): Move bounded existing/external datasets into an application's governed production model without confusing conversion with schema migration, seed data, interactive import, or continuous ETL.
- [Layering and boundaries](../../features/architecture/layering-boundaries.md): Keep capability internals private and concerns layered, so cross-capability coupling only happens through APIs/interfaces.
- [Logging](../../features/server/logging.md): Logging is an **explicit, consistent** cross-cutting concern — a single structured mechanism used the same way everywhere — not `console.log` scattered ad hoc or invented per module.
- [Production runtime baseline](../../features/deployment/production-runtime.md): Define the operational qualities every selected deployment mechanism must realize: one verified artifact, external configuration/secrets, least privilege, persistence, health, observability, safe database lifecycle, backup/restore, upgrade, rollback, and repeatable evidence.
- [Repository pattern](../../features/architecture/repository-pattern.md): Persistence is reached through **repositories** — a per-capability data-access boundary — so domain/service code never issues raw queries or depends on the driver.
- [Request context propagation](../../features/architecture/context-propagation.md): A request carries a **single request context** — established once at the boundary and **threaded down** through service and repository layers — so every layer serving that request sees the same identity, correlation, and transaction.
- [Transaction boundaries](../../features/architecture/transaction-boundaries.md): A use case that performs multiple writes either commits **all** of them or **none** — the transaction boundary is explicit and owned by one layer, not scattered across repositories.
- [User identity context](../../features/architecture/user-identity.md): The acting user's identity — id, roles, and tenant — is a **single context object** built once at the request boundary and **passed down through the layers**, so every layer reads the same principal rather than re-deriving it or pulling it from globals.

## Rules

### Resolve selections into Specs

A preset name records a selection, not a complete architecture. During architecture work, read the selected architecture (`architecture/overview.md` and its relevant topic documents) and the selected stack preset, through the manifest's Method path. Record in the application's Specs the applicable layers, dependency direction, constraints, concrete technology choices, the Targets in scope, and intentional exceptions, with enough meaning to design, build, and verify the affected scope without reopening the preset. Recording a default does not imply the user confirmed it; the Strategy decides when confirmation is needed.

- Entries `mde init` writes, such as `Selected architecture: mdex-application` and `Selected stack: nest-carbon`, are inputs to this resolution. Expand them before treating the decisions as resolved. For a small scope, extend the existing overview; do not create documents just to record a selection.
- Record the adopted meaning once, in its owning topic, adapted to the application rather than copying the catalog. A source reference says where a decision came from; it does not import unstated rules. Approval, alternatives, and open questions stay in Work.
- During ordinary work, use the resolved Specs. Later changes to the Method's architecture or stacks do not change the application's decisions; consult them again only to resolve a missing decision or a requested change.
- Language, runtime, frameworks, database products, UI frameworks, build tools, hosting, and protocols are application decisions, recorded with the architecture or in a technology topic. `mde.json` only locates areas; it never holds these decisions.

### Content

- The overview records layers, boundaries, request flow, and integration points, references the selected stack, and keeps UI, API, service or domain, persistence, and integration concerns separate.
- Each decision states its rationale, constraints, and consequences, and traces to the business needs it serves. It does not restate business requirements or low-level code structure.
- A small application may keep all decisions in the overview plus diagrams; split a topic into its own file only when it becomes substantial.

### Conformance

The code follows the resolved architecture: its layers, dependency direction, boundaries, and cross-cutting mechanisms. A deviation is either fixed or recorded as an explicit exception in the Specs.

### Diagrams

- Create the architecture diagram with the first specification that introduces a component or layer, and the other diagrams the architecture relies on (use-case, logical and physical data model, interaction, state-transition) with the first specifications they depict. Update each whenever a change alters what it shows.
- When a diagram disagrees with the specifications or the code, resolve it in the owning concept rather than only editing the diagram.

## Checks

- Does the architecture reference the selected stack and keep its concerns separate?
- Is each decision traceable to business needs, and is each technology choice resolved, supported, and consistent with it?
- Are the selections from `mde init` resolved into decisions, and are the Targets in scope recorded?
- Does the code conform to the layers, dependency direction, and boundaries, with every deviation recorded as an exception?
- Does the architecture diagram show the components and dependencies the specifications decide, and agree with them?
