---
type: feature
id: prototype
title: Prototype in four visuals
origin: mde
impacts:
  - prototype
---

# Prototype in four visuals

## Purpose

Let the user see, and correct, the application before any of it is built: its use cases and data model, its data, its navigation, and finally its pages, each shown by the MDE runtime against JSON data, with no SQL and no generated code.

## Applicability

Applies when the current Goal is a prototype under the Prototyping Strategy on the prototype stack. On a full stack, the prototype is built as the application itself (see the Prototyping Strategy).

## Impact on prototype

The prototype is built in four steps, in this order. Each step is shown to the user, who corrects it or says go; a correction goes into the Specs, and the step is shown again. A later step does not start while an earlier one is still being corrected.

1. **Use cases and the logical data model.** From the conceptual requirements, render the [use-case diagram](../../metamodel/requirements/use-case-diagram.md) (`docs/diagrams/use-cases.md`) and the [logical data model diagram](../../metamodel/requirements/logical-data-model-diagram.md) (`docs/diagrams/erd.md`) with `mde render-diagrams`. The question for the user: are these the right actors, goals, things, and relationships?
2. **The data, with navigation.** Name the primary entities: the ones the business is about, where a user starts. For each, give a data profile: what identifies a record to people (its display label), its main attributes, its states, and the related entities it leads to. Write sample data for them in the runtime's JSON data (`app/data/seed.json`): a small, connected, fictional set with realistic labels and the states and relationships the model supports. The user browses it in the Workbench's live data view: a primary entity's list, one record's profile, and from there its related records. The question: is this the right information, and does it hang together?
3. **The site navigation.** From the use cases and the primary entities, propose the page set (one line per page: its purpose, its main entity, the roles that use it) and draw the [navigation diagram](../../metamodel/design/navigation-diagram.md) (`docs/diagrams/navigation.md`). The question: can each role get from where it starts to what it needs?
4. **The web pages.** Write the [page specs](../../metamodel/design/page.md) and the [UI catalog](../../metamodel/design/ui-catalog.md): pattern, panels and their sources, actions naming the operations they invoke (`` `entity.op` ``), and navigation. The MDE runtime renders the pages live in the Workbench against the same JSON data, so the user tries them: lists, profiles, forms, and the use cases they carry out. The question: is this the right interaction?

Everything the prototype shows comes from the Specs and the JSON data. Change a Spec or the data, and the runtime shows the change; do not write frontend or backend code, SQL, or migrations for the prototype. When something cannot be shown by the runtime, say so and record it as a limitation; do not work around it with code.

## Checks

- Were the use-case and logical data model diagrams rendered from the current requirements, shown, and confirmed before data was written?
- Does each primary entity have a data profile and connected, fictional sample data in the runtime's JSON data, browsable from its list to a record and its related records?
- Does the navigation diagram cover the page set, with an entry for each role?
- Do the page specs and UI catalog render in the runtime against the JSON data, with every action naming an existing operation?
- Was each step shown to the user and confirmed before the next began, and does the prototype contain no generated code, SQL, or migrations?
