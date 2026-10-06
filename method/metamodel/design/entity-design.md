---
type: concept-type
title: Entity Design
description: How one entity is realized: its operations' design semantics and its Storage View.
icon: 🛠️
---

# Entity Design

An Entity Design records how one [Entity](../requirements/entity.md) is realized: what its operations take and do in the built application, and how it is stored. It is design, so it lives apart from the entity's business meaning, and an agent working on the requirements does not read it. Its rules and checks are in the [application-design](../../targets/design/application-design.md) and [persistence-design](../../targets/design/persistence-design.md) Targets.

## Location

One file per entity, at the entity's own path under `specs/design/` instead of `specs/requirements/`:

```text
specs/requirements/capabilities/service-request-management/service-request/service-request.md   the entity
specs/design/capabilities/service-request-management/service-request/service-request.md         its design
```

The path is the link: tools find an entity's design without an index, and a moved entity moves its design with it. Its frontmatter is `type: entity-design`, and its first line links the entity it realizes.

## Structure

- Design Semantics: for each operation whose realization needs deciding, its inputs and outputs, what it records, the collaborating operations, its transaction and failure behavior; and the realization of the entity's rules and aspects. Short entries, one per operation; what the requirements already say (states, transitions, rules) is not repeated.
- Storage View: the entity's table and columns, as the [Data Model](data-model.md) defines.

Who may run each operation is not here: it is the [Authorization](authorization.md), derived from the use cases.

## Relationships

- It realizes one [Entity](../requirements/entity.md).
- Its Storage View is the entity's part of the [Data Model](data-model.md), which the [Physical Data Model Diagram](physical-data-model-diagram.md) depicts.
