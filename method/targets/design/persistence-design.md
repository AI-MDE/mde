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

## Features

Compiled from the Features that impact this Target (`impacts: [persistence-design]`). Apply each one's *Impact on persistence-design* section and its Checks to the outputs in scope.

- [Audit history](../../features/persistence/audit-history.md): When the business needs to know **who changed what, when** (and optionally the before/after), the entity carries audit fields and/or a history trail — deliberately, per the design, not as an accidental side effect.
- [Optimistic locking](../../features/persistence/optimistic-locking.md): Concurrent updates to the same record must not silently overwrite each other.
- [Physical data realization](../../features/persistence/storage-view-model.md): Record how logical entities, relationships and object-specific concerns map to the selected persistence technology.
- [Schema from entities](../../features/persistence/schema-from-entities.md): Persistence reflects the entity model without making entities artificially owned by one capability — schema follows the confirmed entities, not the other way around.

## Rules

- Entities stay shared concepts: do not make an entity owned by one capability just because one capability writes it first, unless the requirements scope it that way.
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
- Do the outputs pass the Checks of each Feature above that applies to them?
