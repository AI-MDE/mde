---
type: concept-type
title: Architecture Audit
description: A second agent's map from each architecture decision to where it is realized, how it is checked, and whether the code conforms.
icon: 🔬
---

# Architecture Audit

The architecture's [Audit Report](audit-report.md): `evidence/audit/architecture.md`. A second agent, a sub-agent or a fresh session that did not build the code, writes it when [`mde audit`](../../commands/audit.md) asks for the audit. It lets an architect judge whether the code follows the architecture without reading the code; the [Evidence Package](evidence-package.md) counts the decisions it covers and links to it.

## Content

- One row per decision in `specs/architecture/`: where it is realized (paths or modules), how it is checked (a `mde verify` check, a test, or the auditor's judgment), and its status: conforms, violates, or not checked.
- A diagram of the code's actual dependencies (Graphviz DOT rendered to SVG with `mde render-diagrams`), next to the intended [Architecture Diagram](../architecture/architecture-diagram.md), when the stack can produce one.
- A short narrative for decisions no tool can check.

Its rules and checks are in the [evidence](../../targets/app/evidence.md) Target.
