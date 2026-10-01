---
type: concept-type
title: Logical Data Model Diagram
description: Business entities and their relationships, independent of storage technology.
icon: 🧩
extends: diagram
---

# Logical Data Model Diagram

The Logical Data Model (LDM) shows the business [Entities](entity.md) and the relationships between them, independent of any storage technology. It depicts the Entity concepts; it does not define them.

## Owner and location

Requirements owns it. Place it in `requirements/diagrams.md`. Keep the physical realization separate: see [Physical Data Model Diagram](physical-data-model-diagram.md).

## Content

- Entities, named exactly as their Entity concepts.
- Relationships with cardinality and, where it matters, ownership or optionality.
- Key business attributes only when they clarify a relationship. Leave column types, keys, and indexes to the physical model.

## Maintain

Create it with the first entities. Update it whenever an entity or relationship changes. Every entity and relationship shown must exist in the Entity concepts, and the reverse.

## Representation

A Mermaid `erDiagram` in a Markdown fence.
