---
type: concept-type
title: Diagram
description: A version-controlled visual view of knowledge whose semantics remain owned by the concepts it depicts.
icon: 📐
---

# Diagram

A Diagram is a view of modeled knowledge, not an independent owner of policy.

Requirements diagrams may include Use-Case diagrams, Logical Data Models, and business state-transition diagrams. Architecture and Design own their corresponding technical views.

Diagrams must remain consistent with the concepts they depict.

## Kinds

Each kind of diagram has its own definition, which says what it shows, who owns it, where it lives, and how to keep it current:

- [Architecture Diagram](architecture/architecture-diagram.md)
- [Use-Case Diagram](requirements/use-case-diagram.md)
- [Logical Data Model Diagram](requirements/logical-data-model-diagram.md)
- [Physical Data Model Diagram](design/physical-data-model-diagram.md)
- [Interaction Diagram](design/interaction-diagram.md)
- [State-Transition Diagram](requirements/state-transition-diagram.md)
- [Use-Case Behavior Diagram](requirements/use-case-behavior-diagram.md)
- [Navigation Diagram](design/navigation-diagram.md)

Diagrams live under `docs/diagrams/`, not in `specs/`: they are views of Specs, and Specs stay the source of meaning. Each kind uses a text-based, version-controllable representation: a Mermaid fence in its Markdown page, or Graphviz DOT source rendered to SVG with `mde render-diagrams` where the kind says so (the data models and use-case behavior). Rendered SVGs are never edited by hand.
