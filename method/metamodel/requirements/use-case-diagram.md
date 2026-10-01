---
type: concept-type
title: Use-Case Diagram
description: The actors of the application and the use cases each performs.
icon: 🎯
extends: diagram
---

# Use-Case Diagram

Shows the actors and the [Use Cases](use-case.md) they perform. It depicts the Role and Use Case concepts; it does not define them.

## Owner and location

Requirements owns it. Place it in `docs/diagrams/use-cases.md`.

## Content

- Actors, named as the [Roles](role.md) they represent, including external systems that trigger a use case.
- Use cases, named exactly as their Use Case concepts.
- Which actor performs which use case. Group by [Capability](capability.md) when that keeps a large diagram readable.

## Maintain

Create it once the first use case exists. Update it whenever a use case or role is added, renamed, removed, or changes actor. Every use case and every actor shown must exist as a concept, and every use case should appear.

## Representation

Mermaid has no native use-case diagram. Use a `flowchart` with actors as one node shape and use cases as another, and keep that convention consistent across the application.
