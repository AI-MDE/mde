---
type: concept-type
title: Architecture
description: A durable engineering decision or constraint affecting multiple features, components, or future changes.
icon: 🏗️
---

# Architecture Specification

Architecture records durable engineering decisions and constraints that affect multiple features, components, or future changes.

Architecture is a **structural realization** of concerns expressed through the model. It defines how the solution is structured and establishes constraints within which behavior and implementation operate.

Strategy is complementary: Strategy guides how work and behavior are approached, while Architecture constrains the solution within which that work occurs. Strategy may discover or refine Architecture as evidence accumulates, but it must not silently override established architectural decisions.

> **Architecture constrains behavior; Strategy guides behavior.**

## Architecture

A durable engineering decision or constraint affecting multiple features or components. Architecture topic documents use `type: architecture`.

Recommended outline:
- Decision or principle
- Rationale
- Constraints / rules
- Consequences
- Exceptions or unresolved alternatives, when applicable

Architecture should not duplicate business requirements or low-level code structure.

## Framework architecture guidance

The Method's [`architecture/`](../../architecture/README.md) holds reusable, technology-independent architecture guidance by topic; its `overview.md` is also the architecture a project chooses (`mdex-application`):

- `overview.md`
- `domain-and-access.md`
- `api.md`
- `persistence.md`
- `ui.md`
- `testing.md`
- `deployment.md`
- `governance.md`
- `observability-and-identity.md`
- `validation.md`

This guidance defines structural boundaries, constraints, and engineering expectations. They do **not** define an application technology stack.

Language, runtime, frameworks, database products, UI frameworks, build tools, hosting products, and protocol choices are application decisions. Record the selected technology stack in Specs, alongside the architecture or in a dedicated technology topic. Stack presets live in [stacks](../../stacks/README.md); each also lists the Targets in scope for an application on that stack. The root `mde.json` only locates areas; it does not hold these decisions.

### Resolve selections into Specs

A preset name records a selection, not a complete application architecture. During architecture work, the AI reads the selected architecture preset, its relevant guidance topics, and the selected stack preset through the manifest's Method path. It records the applicable layers, dependency direction, constraints, concrete technology choices, the Targets in scope, and intentional exceptions in the application's Specs. Include enough meaning to design, implement, and verify the affected scope without reopening the preset. Resolve approval and unresolved choices according to the selected Strategy; recording a default does not imply user confirmation.

This applies to initial selections written by `mde init`: entries such as `Selected architecture: mdex-application` and `Selected stack: nest-carbon` are inputs for this resolution activity. Expand them before treating the affected architecture or technology decisions as resolved. Use the existing overview for a small scope; do not require additional documents merely to record a selection.

Record the adopted meaning once in its owning application topic, adapting it to the application rather than copying the entire catalog. A source reference may identify where a decision came from, but does not import unstated rules or replace the resolved decision. Approval evidence, alternatives, and unresolved questions remain in Work.

During ordinary work, use the resolved application Specs. Changes to the Method's architecture guidance or stacks do not silently change an initiative's architecture. Consult presets again when resolving a missing decision or when a change is requested, then update the owning Specs under the selected Strategy. This resolution rule concerns the architecture and stack choices; the Strategy remains active guidance.

A small application may consolidate its architecture decisions into `specs/architecture/overview.md` plus diagrams, splitting topics into separate files only when they become substantial.

## Diagrams

Every application must maintain the following [Diagrams](../diagram.md). Each kind's definition says what it shows, who owns it, where it lives, and how to keep it current:

- [Architecture diagram](architecture-diagram.md) — the system's components/layers and their dependencies.
- [Use-case diagram](../requirements/use-case-diagram.md) — actors and the use cases they perform.
- [Logical Data Model](../requirements/logical-data-model-diagram.md) — business entities and their relationships, independent of storage technology.
- [Physical Data Model](../design/physical-data-model-diagram.md) — the persisted representation, when persistent structured data exists.
- [Interaction diagram(s)](../design/interaction-diagram.md) — sequence/flow of key use-case scenarios across relevant system boundaries.
- [Business state-transition diagram(s)](../requirements/state-transition-diagram.md) — lifecycle states, events or operations, and guards for entities or workflows with meaningful states.

Create each at the same time as the first relevant architecture and design specifications and update it whenever a change affects what it depicts.

## Guidance

`specs/architecture/overview.md` records layers, boundaries, request flow, and integration points, referencing the selected technology stack and keeping UI, API, service or domain, persistence, and integration concerns separated. Each architecture decision traces to the business needs it serves. Technology choices are resolved into Specs as described in [Resolve selections into Specs](#resolve-selections-into-specs); a preset name alone is not a resolved choice.

## Checks

- Does the architecture reference the selected stack and keep its concerns separated?
- Is each architecture decision traceable to business needs, and is each technology choice resolved, supported, and consistent with it?
