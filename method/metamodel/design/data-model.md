---
type: concept-type
title: Data Model
description: The physical realization of business entities and relationships in the selected persistence technology.
icon: 🗄️
---

# Data Model

A Data Model is the physical or relational realization of business Entities and Relationships within the selected persistence technology. Its rules and checks are in the [persistence-design](../../targets/design/persistence-design.md) Target.

## Location

The `## Storage View` section of each persisted [Entity](../requirements/entity.md), in the entity's own file, below its business sections. There is no separate data model file: a second list of tables and columns drifts from the entities it describes. Conventions that span entities (column naming, shared types, migration rules) belong in the architecture's persistence topic.

## Structure

An entity's `## Storage View`:

- Its first line names the table (or collection): ``Table: `employees` ``.
- A column table, `Column | Attribute | Type | Constraints`: one row per column, naming the attribute it stores. Every attribute in the entity's Attributes table has exactly one column; a column that stores no attribute says what it is instead (`key`, `foreign key: <relationship>`, `audit`, `version`, or `aspect: <name>` for a column an aspect needs, such as `aspect: ordering` for a position or `aspect: softDelete` for a deletion marker).
- Keys, foreign keys, indexes, and uniqueness that the column rows do not show.
- Notes, for storage choices worth recording.

For example:

Table: `employees`

| Column | Attribute | Type | Constraints |
|---|---|---|---|
| id | key | UUID | PK |
| hire_date | hireDate | DATE | NOT NULL |
| created_at | audit | TIMESTAMPTZ | NOT NULL DEFAULT now() |

The schema realizes the Storage Views; a rename is one edit, of the attribute and its row together.

## Relationships

- It realizes the [Entities](../requirements/entity.md) and their relationships, as the [Logical Data Model Diagram](../requirements/logical-data-model-diagram.md) shows them.
- The [Physical Data Model Diagram](physical-data-model-diagram.md) depicts it.
