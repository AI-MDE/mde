---
type: concept-type
title: Data Model
description: The physical realization of business entities and relationships in the selected persistence technology.
icon: 🗄️
---

# Data Model

A Data Model is the physical or relational realization of business Entities and Relationships within the selected persistence technology. Its rules and checks are in the [persistence-design](../../targets/design/persistence-design.md) Target.

## Location

`specs/design/data-model.md`, plus a `## Storage View` section on each persisted [Entity](../requirements/entity.md).

## Structure

- Purpose
- Tables (or collections)
- Relationships
- Migration rules
- Notes

Each persisted entity's `## Storage View` records its table, every column with its type and constraints, keys, and foreign keys. The schema realizes the Storage Views.

## Relationships

- It realizes the [Entities](../requirements/entity.md) and their relationships, as the [Logical Data Model Diagram](../requirements/logical-data-model-diagram.md) shows them.
- The [Physical Data Model Diagram](physical-data-model-diagram.md) depicts it.
