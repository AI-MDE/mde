---
type: concept-type
title: Data Model
description: The physical realization of business entities and relationships in the selected persistence technology.
icon: 🗄️
---

# Data Model

A Data Model is the physical or relational realization of business Entities and Relationships within the selected persistence technology. Persistence follows the confirmed entity model, not the other way around. The [Physical Data Model Diagram](physical-data-model-diagram.md) depicts it.

## Structure

- Purpose
- Tables (or collections)
- Relationships
- Migration rules
- Notes

Each persisted entity also records its own mapping in a `## Storage View` section: its table, every column with type and constraints, keys, and foreign keys. The schema realizes the Storage Views.

## Guidance

- Derive storage from the entities and their Design Semantics. Resolve keys, columns or documents, constraints, relationships, deletion and retention, audit, and concurrency where they apply.
- Entities stay shared concepts. Do not make an entity owned by one capability just because one capability writes it first, unless the requirements scope it that way.
- Surrogate identity is one choice, not a mandatory aspect. A business identifier the business actually uses remains a requirement, whatever the key.
- Foreign keys and constraints are deliberate and agree with the design; audit and history fields are explicit when needed. Document behavior specific to the database technology when you rely on it.
- Migrations create and change the schema; they follow the Storage Views. Account for every scoped concept that needs persistence, including changes made only in design.
- Keep raw database details behind the repository or service boundary; APIs do not leak them.

## Checks

- Does the physical mapping preserve the logical meaning and the required constraints?
- Are keys, lifecycle, and the selected aspects' realizations explicit?
- For each touched entity, does a migration create its Storage View table with every declared column?
  · evidence: `create table` and its columns, against the entity's `## Storage View`
- Does the actual database agree with the mapping (a schema dump read against the Storage Views)?
- Do APIs and services avoid leaking raw database details?
