---
type: concept-type
title: Architecture
description: A durable engineering decision or constraint affecting multiple features, components, or future changes.
icon: 🏗️
---

# Architecture Specification

Architecture records durable engineering decisions and constraints that affect multiple features, components, or future changes. It is a **structural realization** of concerns expressed through the model: it defines how the solution is structured and the constraints within which behavior and implementation operate. Its rules and checks are in the [architecture](../../targets/design/architecture.md) Target.

> **Architecture constrains behavior; Strategy guides behavior.** The Strategy may discover or refine Architecture, but must not silently override an established decision.

## Location

`specs/architecture/overview.md`, plus one `specs/architecture/<topic>.md` per topic that outgrows it. Topic documents use `type: architecture`. The application's technology-stack decisions and its Targets in scope are recorded here too.

## Structure

Each decision or topic:

- Decision or principle
- Rationale
- Constraints / rules
- Consequences
- Exceptions or unresolved alternatives, when applicable

## Relationships

- It is resolved from the architecture the project chose (the Method's [`architecture/`](../../architecture/README.md)) and its selected [stack](../../stacks/README.md).
- These [Diagrams](../diagram.md) depict it and the concepts it structures:
  - [Architecture diagram](architecture-diagram.md) — components or layers and their dependencies.
  - [Use-case diagram](../requirements/use-case-diagram.md) — actors and the use cases they perform.
  - [Logical data model](../requirements/logical-data-model-diagram.md) — business entities and relationships.
  - [Physical data model](../design/physical-data-model-diagram.md) — the persisted representation.
  - [Interaction diagrams](../design/interaction-diagram.md) — key use-case scenarios across system boundaries.
  - [State-transition diagrams](../requirements/state-transition-diagram.md) — lifecycles of entities or workflows.
