---
type: concept-type
title: Diagram
description: A version-controlled visual view of knowledge whose semantics remain owned by the concepts it depicts.
icon: DIA
---

# Diagram

A Diagram is a view of modeled knowledge, not an independent owner of policy.

Requirements diagrams may include Use-Case diagrams, Logical Data Models, and business state-transition diagrams. Architecture and Design own their corresponding technical views.

Diagrams must remain consistent with the concepts they depict.

## Kinds

Each kind of diagram has its own definition, which says what it shows, who owns it, where it lives, and how to keep it current:

- [Architecture Diagram](architecture-diagram.md)
- [Use-Case Diagram](use-case-diagram.md)
- [Logical Data Model Diagram](logical-data-model-diagram.md)
- [Physical Data Model Diagram](physical-data-model-diagram.md)
- [Interaction Diagram](interaction-diagram.md)
- [State-Transition Diagram](state-transition-diagram.md)

Use a text-based, version-controllable representation (Mermaid, per the [Markdown DSL](../markdown-dsl.md)) so a diagram lives alongside, and stays consistent with, the specifications and code it describes.
