---
type: feature
id: schema-from-entities
title: Schema from entities
origin: mde
impacts:
  - persistence
  - persistence-design
default: n/a
---

# Schema from entities

## Purpose

Persistence reflects the entity model without making entities artificially owned by one
capability — schema follows the confirmed entities, not the other way around.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

Schema/migrations follow the confirmed entity model + each entity's `## Storage View`. Entities
remain shared concepts unless explicitly scoped otherwise. Foreign keys/constraints are
deliberate and aligned with design; audit/history fields are explicit when needed.
PostgreSQL-specific behavior is documented when used.

## Impact on persistence-design

The schema is the realization of the `## Storage View` recorded during design (see
`storage-view-model`).

## Checks

- Does the schema match the entity design / Storage View, with deliberate FKs/constraints?
  · evidence: migrations vs. entity Storage Views
  · when: static
- For each touched entity, does the migration **create its Storage-View table** with **every
  declared column** present?
  · evidence: `create table <table>` + columns vs. the entity's `## Storage View`
  · when: static
- Do APIs/services avoid leaking raw database details unnecessarily?
  · evidence: repository/service boundaries
  · when: static
