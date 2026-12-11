---
type: target
id: architecture
title: Architecture
applies_when:
  - the work selects, resolves, or changes the application's architecture or technology stack
  - the work adds a component, layer, boundary, or cross-cutting mechanism
  - the work changes code in a way that could cross a boundary the architecture sets (checked here; the code itself is checked under the api, server, and persistence Targets)
stage: architecture
---

# Architecture

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good application architecture specification looks like, and how to check that it, and the code, hold to it. Its shape is defined by the [Architecture](../../metamodel/architecture/README.md) concept. The architecture is proposed for each application, in its stack's idiom, and meets the [MDE application contract](../../architecture/overview.md); technology choices are in the [stacks](../../stacks/README.md).

It governs: [Architecture](../../metamodel/architecture/README.md) specifications the [Architecture Diagram](../../metamodel/architecture/diagrams/architecture-diagram.md), and, where one is drawn, the [Interaction Diagram](../../metamodel/architecture/diagrams/interaction-diagram.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Architecture overview | `specs/architecture/overview.md` | always |
| Topic specifications | `specs/architecture/<topic>.md` | when a topic outgrows the overview |
| Targets in scope | in the overview | always |
| Architecture diagram | `specs/architecture/diagrams/architecture.md` | always |
| Interaction diagram | `specs/architecture/diagrams/interactions.md` | with the architecture diagram; a scenario for each boundary that matters |

## Evidence

The rows of the Evidence Package this Target owns: what `mde verify` measures and reports for it, each by its id. Tools take a row's title and what it proves from here.

| Row | Title | Proves | Needs |
|---|---|---|---|
| architecture | Architecture audit | A second agent judged each architecture decision: resolved, traceable to a need, and consistent with the stack and the other decisions. | — |
| architecture-overview | Architecture overview | The architecture names a stack of the Method and Targets that exist, with nothing left as a placeholder. | — |
| architecture-decisions | Architecture decisions | Every architecture decision is stated, none left as an empty heading. | — |
| okf-architecture | OKF compliance | Every architecture Spec is as the [OKF profile](../../metamodel/okf.md) requires: front matter naming a concept type the Meta-model defines, the reserved files, semantic identifiers, and links that resolve. | — |
| architecture-diagrams | Architecture diagrams | The architecture and interaction diagrams are delivered, and those rendered from DOT are current. | — |

## Composed behavior

### Content  `[feature: architecture-content]`

- The overview states the stack, the structure in the stack's idiom with its dependency direction, the decisions this application needs (each with its reason, the alternative turned down, and the business need it serves), where each shared implementation of a Feature lives and how an entity's code reaches it ([Engineering for reuse](../../features/server/engineering-for-reuse.md)), and how each item of the [MDE application contract](../../architecture/overview.md) is met.
- **It links what it relies on, never only names it:** the architecture it was chosen from (`method/architecture/<file>.md` in the application's Method copy), the stack (`method/stacks/<stack>.yaml`), and the framework's own guide when the stack has one (the stack's `guide`, such as the MDE runtime's *Building an application*), so a reader goes from the decision to the document that defines it. A Target, Feature or contract item it says it meets is linked the same way.
- It records decisions, not a restatement of the contract, of general practice, of the requirements, or of the code's file layout. A small application keeps it all in the overview; a topic gets its own file only when it outgrows it.

### Diagrams  `[feature: architecture-diagrams]`

- The [architecture diagram](../../metamodel/architecture/diagrams/architecture-diagram.md) (`specs/architecture/diagrams/architecture.md`) is drawn with the architecture: its components, layers, and dependencies, as decided. `mde verify` requires it.
- An [interaction diagram](../../metamodel/architecture/diagrams/interaction-diagram.md) (`specs/architecture/diagrams/interactions.md`) is drawn only where a flow is not plain from the architecture diagram (a concurrency decision, an integration, an event); when it exists it is checked like the others.
- Each diagram lives in the `diagrams/` folder of the section it shows, and changes when what it shows changes; a disagreement is resolved in the owning concept, never only in the diagram.

### Propose and confirm  `[feature: architecture-resolve-selections-into-specs]`

The architecture is proposed for this application and confirmed by the user before anything is built on it ([MDE application contract](../../architecture/overview.md#the-proposal)).

- The selections `mde init` writes (`Selected architecture: multi-layered`, `Selected stack: nest-carbon`) are inputs: the stack is taken or proposed, and the architecture written for this application, never copied from the Method.
- Language, runtime, frameworks, database, UI framework, build tools, hosting and protocols are the application's decisions, recorded in its architecture; `mde.json` only locates areas.
- Recording a proposal does not mean the user confirmed it; the confirmation is recorded in Work. Later changes to the Method's contract or stacks do not change the application's decisions; consult them again only for a missing decision or a requested change.

### OKF compliance  `[feature: okf-compliance]`

- Each architecture Spec follows the same profile, and every relative link in it resolves.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/architecture.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
