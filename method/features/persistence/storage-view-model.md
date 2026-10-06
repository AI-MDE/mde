---
type: feature
id: storage-view-model
title: Physical data realization
origin: mde
impacts:
  - persistence-design
default: n/a
---

# Physical data realization

## Purpose

Record how logical entities, relationships and object-specific concerns map to the selected persistence technology.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence-design

- Storage follows the confirmed entity model, not the other way around. Derive it from the entities and their Entity Design, resolving keys, columns or documents, constraints, relationships, deletion and retention, audit, and concurrency where they apply.

- Fill each persisted entity's `## Storage View` in its [Entity Design](../../metamodel/design/entity-design.md) file (the entity's path under `specs/design/`), mapping each column to the attribute it stores. Never create another physical model or data model file, and never restate the business attributes: one entity, one design file at the mirrored path, so the business view and its storage cannot drift apart, and the requirements carry no storage.

- Surrogate identity is one choice, not a mandatory aspect. A business identifier the business actually uses remains a requirement, whatever the key.

## Checks

- Does the physical mapping preserve the logical meaning and the required constraints?
- Is each persisted entity's storage in the `## Storage View` of its Entity Design file, with no other physical model file? Does every attribute have exactly one column, and does every other column say what it is (key, foreign key, audit, version)?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on persistence

Realize the adopted mapping with appropriate schema/collections, migrations and data access. Verify all scoped logical concepts needing persistence are accounted for, including design-only changes.
