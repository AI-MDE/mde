---
type: feature
kind: build
id: architecture-diagrams
title: Diagrams
origin: mde
impacts:
  - architecture
---

# Diagrams

## Purpose

The architecture is drawn: its components and their dependencies, and, where a flow is not plain from that, how they interact.

## Impact on architecture

- The [architecture diagram](../../metamodel/architecture/diagrams/architecture-diagram.md) (`specs/architecture/diagrams/architecture.md`) is drawn with the architecture: its components, layers, and dependencies, as decided. `mde verify` requires it.
- An [interaction diagram](../../metamodel/architecture/diagrams/interaction-diagram.md) (`specs/architecture/diagrams/interactions.md`) is drawn only where a flow is not plain from the architecture diagram (a concurrency decision, an integration, an event); when it exists it is checked like the others.
- Each diagram lives in the `diagrams/` folder of the section it shows, and changes when what it shows changes; a disagreement is resolved in the owning concept, never only in the diagram.

## Verify

- `architecture-interaction-diagrams` [architecture · check] Is the architecture diagram delivered with the architecture, in `specs/architecture/diagrams/`, and any interaction diagram there current (`mde verify`, Architecture diagrams row)?
  ```check
  Then every diagram the Method requires of the architecture must be delivered, and every rendered SVG current
  ```

## Audit

- Does the architecture diagram show every component and dependency the architecture decides, and only those?
- Where an interaction diagram exists, does it show the flow as the architecture decides and the code does it?
