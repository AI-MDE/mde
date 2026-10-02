---
type: concept-type
title: Architecture Review
description: A map from each architecture decision to where it is realized, how it is checked, and whether the code conforms.
icon: 🔬
---

# Architecture Review

The architecture review map: `evidence/architecture/review.md`. It lets an architect judge whether the code follows the architecture without reading the code. It is the one written page in `evidence/`; the [Evidence Package](evidence-package.md) links to it.

## Content

- One row per decision in `specs/architecture/`: where it is realized (paths or modules), how it is checked (an automated rule, a test, or review), and its status: conforms, violates, or not checked.
- A diagram of the code's actual dependencies (Graphviz DOT rendered to SVG with `mde render-diagrams`), next to the intended [Architecture Diagram](../architecture/architecture-diagram.md), when the stack can produce one.
- A short narrative for decisions no tool can check.

## Rules

- A decision marked "not checked" is shown as such, never as conforming.
- Each violation is also recorded as a [Finding](../work/finding.md).
