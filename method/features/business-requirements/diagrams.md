---
type: feature
id: business-requirements-diagrams
title: Diagrams
origin: mde
impacts:
  - business-requirements
---

# Diagrams

## Purpose

The "Diagrams" rules of the business-requirements Target that no other Feature supplies.

## Impact on business-requirements

Diagrams are views; they never hold meaning the concepts lack. DOT is the source, rendered to SVG with `mde render-diagrams`; never edit an SVG by hand.

- **Use-case diagram:** create it with the first use case; update it whenever a use case or role is added, renamed, removed, or changes actor.
- **Use-case behavior diagram:** update it whenever the use case's steps, branches, or outcomes change.
- **Logical data model diagram:** create it with the first entities; update it whenever an entity or relationship changes.
- **State-transition diagram:** create it when the concept defines its states; update it whenever states, transitions, or guards change.

## Checks

- **Diagrams:** Does every element in a diagram exist as a concept, and does every concept in scope appear? Is each SVG rendered from its current DOT source (`mde render-diagrams --check`)?
