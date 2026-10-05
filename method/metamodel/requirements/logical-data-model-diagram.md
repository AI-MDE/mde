---
type: concept-type
title: Logical Data Model Diagram
description: Business entities, their business attributes, and their relationships, independent of storage technology.
icon: 🧩
extends: diagram
---

# Logical Data Model Diagram

The Logical Data Model (LDM) shows the business [Entities](entity.md), their business attributes, and the relationships between them, independent of any storage technology. It depicts the Entity concepts; it does not define them.

## Owner and location

Requirements owns it, in `specs/requirements/diagrams/erd.md`: the diagram, then a `## Reading` section that states each relationship in plain English. Keep the physical realization separate: see [Physical Data Model Diagram](../design/physical-data-model-diagram.md).

When one diagram would show more than about a dozen entities, split it, one page per [Capability](capability.md): `erd-<capability>.md`, each a Logical Data Model Diagram of its own showing the capability's entities with their attributes, and the entities of other capabilities they relate to without them. `erd.md` then shows every entity without attributes, only their relationships, and links each capability's page.

## Content

- Entities, named exactly as their Entity concepts.
- Each entity's business attributes, with a logical type (`string`, `number`, `date`, `boolean`, `enum`, `money`, …), the identifier first. The attributes are those of the Entity concept; no foreign keys, join tables, audit columns, or storage types, which belong to the physical model.
- Relationships with their cardinality and a verb label read from the first entity to the second (`Customer ||--o{ Equipment : owns`). A many-to-many relationship is one line with its cardinality on both ends; an entity of its own appears only when the business gives the association meaning of its own (an Assignment with a role and dates).

## Representation

A Mermaid `erDiagram` in a Markdown fence: crow's-foot cardinality on each line, each entity with its attribute block (`type name`), `PK` after the identifier. Name entities in upper snake case or as their concepts (`SERVICE_REQUEST` or `ServiceRequest`), the same way throughout the application.

When to create and update it, and its checks, are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.
