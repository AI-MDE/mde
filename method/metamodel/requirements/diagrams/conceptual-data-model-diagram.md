---
type: concept-type
title: Conceptual Data Model Diagram
description: The application's capabilities, the main entities of each, and how they relate.
icon: 🗺️
extends: diagram
---

# Conceptual Data Model Diagram

The Conceptual Data Model (CDM) shows the whole application at the level of its **main entities**: the entities that are no other entity's part (no composition holds them), grouped by their home [Capability](../model/capability.md), and which relate. It depicts the Capability and Entity concepts; it does not define them. An entity's parts, attributes and inner relationships are in its capability's [Logical Data Model Diagram](logical-data-model-diagram.md).

## Owner and location

Requirements owns it, in `specs/requirements/diagrams/erd.md`: the diagram, then a `## Reading` section that states each link between main entities in plain English. Create it with the first entities; update it whenever a main entity is added, renamed, or removed, or a relationship between two of them (or between their parts) starts or stops.

## Content

- Each main entity, inside its home capability. No parts and no attributes.
- A line between two main entities where one of them, or one of its parts, has a relationship to the other or to one of its parts, labeled with that relationship's Role. Several relationships between the same two are one line, with their roles. No cardinality: a line summarizes entity relationships, and a count between whole groups would mislead.
- An entity used by a capability other than its home is shown once, in its home.

## Representation

A Mermaid `flowchart` in a Markdown fence: one `subgraph` per capability, each main entity a node inside its capability, each link an edge labeled with its roles (`Resource -->|assigned to| Assignment`).

When to create and update it, and its checks, are in the [business-requirements](../../../targets/requirements/business-requirements.md) Target.
