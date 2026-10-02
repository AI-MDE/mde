---
type: target
id: persistence-design
title: Persistence design
---

# Persistence design

What a good physical data design looks like, and how to check it: how the business entities are stored, as the design persistence is built from. Its shape is defined by the [Data Model](../../metamodel/design/data-model.md) concept and each entity's Storage View; the built schema is checked by the [persistence](../app/persistence.md) Target.

## Applies when

- the work designs or changes how entities are stored: tables or collections, keys, constraints, relationships;
- the work designs audit history or concurrency control for the data.

## Governs

[Data Model](../../metamodel/design/data-model.md), the Storage View on each [Entity](../../metamodel/requirements/entity.md), and the [Physical Data Model Diagram](../../metamodel/design/physical-data-model-diagram.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Storage View | on each persisted entity (`## Storage View`) | per persisted entity |
| Data Model | `specs/design/data-model.md` | when persistent structured data exists |
| Physical data model diagram | `docs/diagrams/pdm.dot`, rendered to SVG | with the first Data Model |

## Rules

- Storage follows the confirmed entity model, not the other way around. Derive it from the entities and their Design Semantics, resolving keys, columns or documents, constraints, relationships, deletion and retention, audit, and concurrency where they apply.
- Entities stay shared concepts: do not make an entity owned by one capability just because one capability writes it first, unless the requirements scope it that way.
- Surrogate identity is one choice, not a mandatory aspect. A business identifier the business actually uses remains a requirement, whatever the key.
- Foreign keys and constraints are deliberate and agree with the design; audit and history fields are explicit when needed. Document behavior specific to the database technology when you rely on it.
- Migrations create and change the schema and follow the Storage Views. Account for every scoped concept that needs persistence, including changes made only in design.
- Raw database details stay behind the repository or service boundary; APIs do not leak them.
- Create the physical data model diagram with the first Data Model, and update it whenever the Data Model or the persistence technology changes. Keep it traceable to the logical data model: every business entity accounted for, and the diagram agreeing with the schema it depicts.

## Checks

- Does the physical mapping preserve the logical meaning and the required constraints?
- Are keys, lifecycle, and the selected aspects' realizations explicit?
- For each touched entity, does a migration create its Storage View table with every declared column (`create table` and its columns against the entity's Storage View)?
- Does the actual database agree with the mapping (a schema dump read against the Storage Views)?
- Do APIs and services avoid leaking raw database details?
- Does the physical data model diagram account for every business entity and agree with the schema?

## Features still to fold

Until they are folded into the persistence area, these Features still apply, with their Checks:

- [audit-history](../../features/persistence/audit-history.md)
- [optimistic-locking](../../features/persistence/optimistic-locking.md)
