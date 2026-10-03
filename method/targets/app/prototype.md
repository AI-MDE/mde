---
type: target
id: prototype
title: Prototype
applies_when:
  - the current Goal is a prototype under the Prototyping Strategy
  - the application uses the prototype stack
---

# Prototype

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good prototype looks like, and how to check it: the application shown before it is built, in four visuals the user can correct (use cases and the logical data model, the data with its navigation, the site navigation, and the web pages), each produced by the MDE runtime from the Specs and JSON data, with no SQL and no generated code.

It governs: the requirements and design Specs the prototype shows, the runtime's JSON data, and the diagrams under `docs/diagrams/`.

## Outputs

| Output | Where | When |
|---|---|---|
| Use-case and logical data model diagrams | `docs/diagrams/use-cases.md`, `docs/diagrams/erd.md` | step 1 |
| Primary entities' data profiles and sample data | the entity specs, and the runtime's JSON data (`app/data/seed.json`) | step 2 |
| Page set and navigation diagram | `docs/diagrams/navigation.md` | step 3 |
| Page specs and UI catalog | `specs/design/pages/`, `specs/design/ui-catalog.md` | step 4 |

## Composed behavior

### Prototype in four visuals  `[feature: prototype]`

The prototype is built in four steps, in this order. Each step is shown to the user, who corrects it or says go; a correction goes into the Specs, and the step is shown again. A later step does not start while an earlier one is still being corrected.

1. **Use cases and the logical data model.** From the conceptual requirements, render the [use-case diagram](../../metamodel/requirements/use-case-diagram.md) (`docs/diagrams/use-cases.md`) and the [logical data model diagram](../../metamodel/requirements/logical-data-model-diagram.md) (`docs/diagrams/erd.md`) with `mde render-diagrams`. The question for the user: are these the right actors, goals, things, and relationships?
2. **The data, with navigation.** Name the primary entities: the ones the business is about, where a user starts. For each, give a data profile: what identifies a record to people (its display label), its main attributes, its states, and the related entities it leads to. Write sample data for them in the runtime's JSON data (`app/data/seed.json`): a small, connected, fictional set with realistic labels and the states and relationships the model supports. The user browses it in the Workbench's live data view: a primary entity's list, one record's profile, and from there its related records. The question: is this the right information, and does it hang together?
3. **The site navigation.** From the use cases and the primary entities, propose the page set (one line per page: its purpose, its main entity, the roles that use it) and draw the [navigation diagram](../../metamodel/design/navigation-diagram.md) (`docs/diagrams/navigation.md`). The question: can each role get from where it starts to what it needs?
4. **The web pages.** Write the [page specs](../../metamodel/design/page.md) and the [UI catalog](../../metamodel/design/ui-catalog.md): pattern, panels and their sources, actions naming the operations they invoke (`` `entity.op` ``), and navigation. The MDE runtime renders the pages live in the Workbench against the same JSON data, so the user tries them: lists, profiles, forms, and the use cases they carry out. The question: is this the right interaction?

Everything the prototype shows comes from the Specs and the JSON data. Change a Spec or the data, and the runtime shows the change; do not write frontend or backend code, SQL, or migrations for the prototype. When something cannot be shown by the runtime, say so and record it as a limitation; do not work around it with code.

## Validation checks

See `targets/verification/prototype.md` — the checks for this target compile there, not here.
