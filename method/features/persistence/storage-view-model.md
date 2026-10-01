---
type: feature
id: storage-view-model
title: Physical data realization
origin: mde
impacts:
  - persistence-design
  - persistence
default: n/a
---

# Physical data realization

## Purpose

Record how logical entities, relationships and object-specific concerns map to the selected persistence technology.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence-design

Use the current Data Model and owning Entity Design Semantics for storage choices. Resolve keys, columns/documents, constraints, relationships, deletion/retention, audit and concurrency where applicable. Surrogate identity is one choice, not a mandatory aspect absent from the current catalog. Logical business identifiers remain requirements when the business uses them.

## Impact on persistence

Realize the adopted mapping with appropriate schema/collections, migrations and data access. Verify all scoped logical concepts needing persistence are accounted for, including design-only changes.

## Checks

- Does the physical mapping preserve logical meaning and required constraints?
- Are key, lifecycle and selected aspect realizations explicit?
- Does actual storage agree with the adopted mapping?
