---
type: concept-type
title: Data Model
description: The physical realization of business entities and relationships in the selected persistence technology.
icon: 🗄️
---

# Data Model

A Data Model is the physical or relational realization of business Entities and Relationships within the selected persistence technology. Its rules and checks are in the [persistence-design](../../targets/design/persistence-design.md) Target.

## Location

The `## Storage View` section of each persisted [Entity](../requirements/entity.md)'s [Entity Design](entity-design.md) file: the same path under `specs/design/` as the entity's spec under `specs/requirements/`. One Storage View per entity, beside the entity's other design and never in the requirements, so reading the business model does not load table and column names. There is no other list of tables and columns: a second one drifts from the entities it describes. Conventions that span entities (column naming, shared types, migration rules) belong in the architecture's persistence topic.

Applications from before Entity Design keep the Storage View in the entity's own file; `mde verify` reads it there when the entity has no design file.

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
