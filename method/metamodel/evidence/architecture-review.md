---
type: concept-type
title: Architecture Review
description: A map from each architecture decision to where it is realized, how it is checked, and whether the code conforms.
icon: 🔬
extends: evidence
---

# Architecture Review

The architecture review map: `evidence/architecture/review.md`. It lets an architect judge whether the code follows the architecture without reading the code.

## Content

- One row per decision in `specs/architecture/`: where it is realized (paths or modules), how it is checked (an automated rule, a test, or review), and its status: conforms, violates, or not checked.
- A diagram of the code's actual dependencies (Graphviz DOT rendered to SVG with `mde render-diagrams`), next to the intended [Architecture Diagram](../architecture/architecture-diagram.md).
- Each violation found, for example a capability importing another's internals or a route calling a repository directly.
- A narrative for decisions no tool can check.

## Rules

- The map and the dependency diagram are generated; the narrative is written and marked as such.
- A decision marked "not checked" is shown as such, never as conforming.
- Violations are also recorded as [Findings](finding.md).
