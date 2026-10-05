---
type: feature
id: use-case-wizards
title: Use-case wizards
origin: mde
impacts:
  - ui-design
  - web-ui
  - prototype
---

# Use-case wizards

## Purpose

A user should be able to start from what they want to do, not from where the data lives. Each use case a role performs is offered to that role as a wizard: chosen from a list of the use cases the current user's role may perform, and stepped through to its outcome. Its steps come from the use case's Spec (its preconditions, inputs, flow, the operations it invokes, and its outcome), and they reuse the application's existing pages and components; a wizard never re-implements a list, a detail view, or a form the application already has. This applies to every application with a user interface, prototype or built; a capability's workflow across several use cases is a [guided workflow](../prototyping/guided-workflows.md).

## Impact on ui-design

- The page set has a **use-case launcher** for each role (a page, or a panel of the role's start page or dashboard): the use cases whose actors include the role, grouped by capability, each with its goal. The launcher is in the [navigation diagram](../../metamodel/design/navigation-diagram.md).
- Each use case a user performs is a **wizard**, its steps derived from its Spec:
  1. **Choose** the subject: a record that meets the preconditions (a Submitted request), from the existing list, filtered to qualifying records. Skipped when the use case creates its subject.
  2. **Enter** the inputs the use case and its operations take, in the existing form for them.
  3. **Review** the subject and the inputs, with the existing detail view.
  4. **Act**: invoke the declared operations, in the flow's order.
  5. **Outcome**: the result as the use case states it (the record in its new state), with a link to the record's own page.

  A step with nothing to do is skipped; a use case whose flow has more decisions has a step for each. An alternative flow is a branch the wizard offers where the Spec has it.
- Record, per use case, its wizard's steps and the existing page, panel, or component each step reuses. A step that needs a component the application does not have is a gap in the page set, designed as a component of its own, not drawn into the wizard alone.
- A use case also remains reachable where its subject is shown: the operation's action on the record's own page. The wizard is the guided way to it, not the only way.

## Impact on web-ui

- **From the Specs, not copied.** The launcher's use cases, their actors, and their steps come from the use-case Specs: read at run time (from the MDE runtime's `GET /use-cases`) or generated from the Specs at build time. A hand-written list of use cases in the page is not allowed: it drifts from the Specs.
- **Filtered by role.** The launcher shows the use cases the current user's role may perform, and updates when the role changes (a role switch in a prototype, a sign-in in the application). Each step enforces the same authorization as the page it reuses; the server is the authority, the filter is a convenience.
- **Reused, not duplicated.** Each step renders the existing list, detail, or form component, configured for the step (a list filtered to the precondition's state), never a copy of its markup.
- **Behavior.** The wizard shows its steps and the current one; Back keeps what was entered; Cancel leaves no change behind; nothing is written before the Act step. A failed operation is shown on the Act step with the server's message, and the user can correct and retry. Finishing goes to the Outcome step and from there to the record's page.

## Impact on prototype

- When the prototype has pages (step 4), they include the use-case launcher and wizards, reading the use cases from the runtime's `GET /use-cases` (actors, preconditions, flow, operations, outcome) and running each operation through `POST /api/<entity>/<operation>`. With no pages, the Workbench's Live use-case walkthrough plays this part.

## Checks

- Does each role have a use-case launcher listing exactly the use cases whose actors include it, read from the Specs and updated when the role changes?
- Does each use case a user performs have a wizard whose steps follow its Spec (choose a subject meeting the preconditions, enter its inputs, review, act through its declared operations, show the outcome), with each step reusing an existing page, panel, or component?
- Does the wizard write nothing before its Act step, show a failed operation's message on that step, and keep entered values on Back?
