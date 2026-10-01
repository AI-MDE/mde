---
type: concept-type
title: Physical Data Model Diagram
description: The persisted representation of the business entities in the selected persistence technology.
icon: 🗄️
extends: diagram
---

# Physical Data Model Diagram

The Physical Data Model (PDM) shows how the business entities are persisted in the selected technology. It depicts the [Data Model](data-model.md) concept; it does not define it. Maintain it only when persistent structured data exists.

## Owner and location

Design owns it. Author it in `docs/diagrams/pdm.dot`, render it to `pdm.svg`, and embed the SVG in `docs/diagrams/pdm.md`.

## Content

- Tables or collections, with keys and foreign keys.
- Columns and types where they matter to the design; avoid duplicating the Data Model text.
- Realization of each business relationship, including join structures.

## Maintain

Create it with the first Data Model specification. Update it whenever the Data Model or the persistence technology changes. Keep it traceable to the [Logical Data Model Diagram](../requirements/logical-data-model-diagram.md): each business entity should be accounted for, and the diagram must agree with the schema it depicts.

## Representation

Graphviz DOT source, rendered to SVG with `mde render-diagrams`. The DOT file is the source; never edit the SVG by hand.
