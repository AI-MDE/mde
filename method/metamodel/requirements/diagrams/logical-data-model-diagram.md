---
type: concept-type
title: Logical Data Model Diagram
description: The entities of one capability, their business attributes, and their relationships, independent of storage technology.
icon: ⛓️
extends: diagram
---

# Logical Data Model Diagram

The Logical Data Model (LDM) shows the inside of one [Capability](../model/capability.md): its [Entities](../model/entity.md), their parts, their business attributes, and their relationships, independent of any storage technology. It depicts the Entity concepts; it does not define them. How the capabilities' main entities relate to each other is the [Conceptual Data Model Diagram](conceptual-data-model-diagram.md).

## Owner and location

Requirements owns it: one per capability, `specs/requirements/diagrams/erd-<capability>.md`: the diagram, then a `## Reading` section that states each relationship in plain English. When one diagram would show more than about a dozen entities, split it one page per main entity with its parts (`erd-<entity>.md`). Create it with the capability's first entities; update it whenever one of its entities, attributes, or relationships changes, or the level of detail the application uses changes. Keep the physical realization separate: see [Physical Data Model Diagram](../../design/diagrams/physical-data-model-diagram.md).

An application from before Method 0.7.0 may have one page per ABE (`erd-<abe>.md`): each is the page of that entity with its parts, and needs no change.

## Content

- The capability's entities at the level of detail the application uses, named exactly as their Entity concepts, each main entity with its parts.
- Each entity's business attributes, with a logical type (`string`, `number`, `date`, `boolean`, `enum`, `money`, …), the identifier first. The attributes are those of the Entity concept; no foreign keys, join tables, audit columns, or storage types, which belong to the physical model.
- Each relationship from the entities' Relationships tables, with its cardinality and its Role read from the first entity to the second (`Resource ||--o{ Availability : "has availability"`).
- An entity of another capability that an entity here relates to, as a box with no attributes, labeled with its capability, so the boundary shows.

## Representation

A Mermaid `erDiagram` in a Markdown fence: crow's-foot cardinality on each line, each entity with its attribute block (`type name`), `PK` after the identifier. A composition is a solid line (`--`, identifying); a reference or association is a dashed line (`..`, non-identifying). Name entities as their concepts (`ServiceRequest`), the same way throughout the application.

When to create and update it, and its checks, are in the [business-requirements](../../../targets/requirements/business-requirements.md) Target.
