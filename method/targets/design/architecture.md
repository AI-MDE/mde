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

## Rules

### Resolve selections into Specs

A preset name records a selection, not a complete architecture. During architecture work, read the selected architecture (`architecture/overview.md` and its relevant topic documents) and the selected stack preset, through the manifest's Method path. Record in the application's Specs the applicable layers, dependency direction, constraints, concrete technology choices, the Targets in scope, and intentional exceptions, with enough meaning to design, build, and verify the affected scope without reopening the preset. Recording a default does not imply the user confirmed it; the Strategy's rigor decides when confirmation is needed.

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

## Features still to fold

Until they are folded into this Target or the architecture they belong to, these Features still apply, with their Checks:

- [adapter-isolation](../../features/integration/adapter-isolation.md)
- [authentication](../../features/architecture/authentication.md)
- [business-event-recording](../../features/architecture/business-event-recording.md)
- [capability-api-boundary](../../features/api/capability-api-boundary.md)
- [capability-slices](../../features/architecture/capability-slices.md)
- [capability-vertical-slices](../../features/server/capability-vertical-slices.md)
- [context-propagation](../../features/architecture/context-propagation.md)
- [cross-cutting-concerns](../../features/architecture/cross-cutting-concerns.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [layering-boundaries](../../features/architecture/layering-boundaries.md)
- [logging](../../features/server/logging.md)
- [production-runtime](../../features/deployment/production-runtime.md)
- [repository-pattern](../../features/architecture/repository-pattern.md)
- [shared-access-enforcer](../../features/architecture/shared-access-enforcer.md)
- [transaction-boundaries](../../features/architecture/transaction-boundaries.md)
- [user-identity](../../features/architecture/user-identity.md)
