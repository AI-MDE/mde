---
type: feature
id: architecture-diagrams
title: Diagrams
origin: mde
impacts:
  - architecture
---

# Diagrams

## Purpose

The "Diagrams" rules of the architecture Target that no other Feature supplies.

## Impact on architecture

- Create the architecture diagram with the first specification that introduces a component or layer, and the other diagrams the architecture relies on (use-case, logical and physical data model, interaction, state-transition) with the first specifications they depict. Update each whenever a change alters what it shows.
- When a diagram disagrees with the specifications or the code, resolve it in the owning concept rather than only editing the diagram.
