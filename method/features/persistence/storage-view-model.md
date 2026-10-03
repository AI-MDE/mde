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

- Storage follows the confirmed entity model, not the other way around. Derive it from the entities and their Design Semantics, resolving keys, columns or documents, constraints, relationships, deletion and retention, audit, and concurrency where they apply.

- Surrogate identity is one choice, not a mandatory aspect. A business identifier the business actually uses remains a requirement, whatever the key.

## Checks

- Does the physical mapping preserve the logical meaning and the required constraints?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on persistence

Realize the adopted mapping with appropriate schema/collections, migrations and data access. Verify all scoped logical concepts needing persistence are accounted for, including design-only changes.
