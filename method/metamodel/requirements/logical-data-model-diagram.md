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

Requirements owns it. Author it in `docs/diagrams/erd.dot`, render it to `erd.svg`, and embed the SVG in `docs/diagrams/erd.md` together with a `## Reading` section that states each relationship in plain English. Split into one diagram per capability when a single diagram becomes unreadable. Keep the physical realization separate: see [Physical Data Model Diagram](../design/physical-data-model-diagram.md).

## Content

- Entities, named exactly as their Entity concepts.
- Relationships with cardinality and, where it matters, ownership or optionality.
- No attributes: they live in the Entity concepts. Column types, keys, and indexes belong to the physical model.

## Maintain

Create it with the first entities. Update it whenever an entity or relationship changes. Every entity and relationship shown must exist in the Entity concepts, and the reverse.

## Representation

Graphviz DOT source, rendered to SVG with `mde render-diagrams`. Entities are bare nodes (no attributes); each edge carries its cardinality and a verb label (for example, "is assigned to"). The DOT file is the source; never edit the SVG by hand.
