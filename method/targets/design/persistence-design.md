---
type: target
id: persistence-design
title: Persistence design
applies_when:
  - the work designs or changes how entities are stored: tables or collections, keys, constraints, relationships
  - the work designs audit history or concurrency control for the data
---

# Persistence design

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good physical data design looks like, and how to check it: how the business entities are stored, as the design persistence is built from. Its shape is defined by the [Data Model](../../metamodel/design/data-model.md) concept and each entity's Storage View; the built schema is checked by the [persistence](../app/persistence.md) Target.

It governs: [Data Model](../../metamodel/design/data-model.md), the Storage View in each [Entity](../../metamodel/requirements/entity.md)'s [Entity Design](../../metamodel/design/entity-design.md), and the [Physical Data Model Diagram](../../metamodel/design/physical-data-model-diagram.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Storage View | in each persisted entity's Entity Design file (`## Storage View`), the entity's path under `specs/design/` | per persisted entity |
| Physical data model diagram | `specs/design/diagrams/pdm.md` (a Mermaid `erDiagram`; one page per capability when large), drawn from the Storage Views | with the first Storage View |

## Composed behavior

### Audit history  `[feature: audit-history]`

- **Audit history** is opt-in per entity, driven by a business rule or use case that asks for it. The design names which entities are audited and to what depth: audit fields only (`created_at`, `created_by`, `updated_at`, `updated_by` at least), or full change history (an `<entity>_history` table or an append-only change log), recorded in the Storage View.

### Optimistic locking  `[feature: optimistic-locking]`

- **Optimistic locking** is opt-in per entity: a concurrently editable entity declares a version token in its Storage View (an integer `version`, or a row version or timestamp used as a concurrency token). The design records which entities need it and which token they use; an editable entity that omits it says why.

### persistence-design rules  `[feature: persistence-design-rules]`

- Entities stay shared concepts: do not make an entity owned by one capability just because one capability writes it first, unless the requirements scope it that way.
- Foreign keys and constraints are deliberate and agree with the design; audit and history fields are explicit when needed. Document behavior specific to the database technology when you rely on it.
- Raw database details stay behind the repository or service boundary; APIs do not leak them.
- Create the physical data model diagram with the first Data Model, and update it whenever the Data Model or the persistence technology changes. Keep it traceable to the logical data model: every business entity accounted for, and the diagram agreeing with the schema it depicts.

### Schema from entities  `[feature: schema-from-entities]`

- Migrations create and change the schema and follow the Storage Views. Account for every scoped concept that needs persistence, including changes made only in design.

### Physical data realization  `[feature: storage-view-model]`

- Storage follows the confirmed entity model, not the other way around. Derive it from the entities and their Entity Design, resolving keys, columns or documents, constraints, relationships, deletion and retention, audit, and concurrency where they apply.

- Fill each persisted entity's `## Storage View` in its [Entity Design](../../metamodel/design/entity-design.md) file (the entity's path under `specs/design/`), mapping each column to the attribute it stores. Never create another physical model or data model file, and never restate the business attributes: one entity, one design file at the mirrored path, so the business view and its storage cannot drift apart, and the requirements carry no storage.

- Surrogate identity is one choice, not a mandatory aspect. A business identifier the business actually uses remains a requirement, whatever the key.

## Validation checks

See `targets/verification/persistence-design.md` — the checks for this target compile there, not here.
