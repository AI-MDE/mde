---
type: feature
kind: build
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

A user should be able to start from what they want to do, not from where the data lives. Each use case a role performs is offered to that role as a wizard: chosen from a list of the use cases the current user's role may perform, and walked step by step to its outcome, **inside the wizard, on the application's own working pages**. The wizard is a frame around those pages: it shows the use case's steps from its Spec, embeds the real page for the current step, knows when that page has done its part, and moves on. The user never leaves the wizard to do a step, and never tells the wizard what happened: the page did it, so the wizard knows. This applies to every application with a user interface, prototype or built; a capability's workflow across several use cases is a [guided workflow](../prototyping/guided-workflows.md).

## Impact on ui-design

- Each role's landing page has a **use-case launcher**: the use cases the role is an actor of, by capability, each with its goal in plain words.
- Each use case is a **wizard**: its steps from its Spec, named as the Spec names them for a person (never operation ids), each embedding the application's own page for that step (the same page used outside the wizard, without the application's menus): **Choose** the subject (the list, filtered by the preconditions; skipped when the use case creates it), **each step of the flow**, then the **Outcome** (the record in its new state, linked). An alternative flow is a branch; a step with nothing to do is skipped.
- A step that needs a page the application lacks is a gap in the page set, built as a page of its own. The use case stays reachable from its record's page too.

## On the MDE runtime

The framework realizes this Feature itself: **How do I…**, on every role's menu, lists the use cases the role is an actor of, and *Follow these steps* walks each one on the entity pages, from its Spec. Design no wizard or use-case page for it, and put none on a menu: a page of kind `page` with no panels is drawn by nothing, and `mde verify` reports it (`design-coverage`). Each role's menu offers the pages of the entities its use cases invoke (or a page related to them).

## Impact on web-ui

- **The shell** shows the steps, the current one and the subject chosen, with Back, Next and Cancel, and renders the step's page as a nested view of the same application (an `<iframe>` only for another application's page, on the same origin).
- **Context in, completion out.** The shell passes what the step needs in the address (`?subject=...&step=...`); the page signals its completion with its result (an event, or `postMessage` from an `<iframe>`), and only then is Next enabled. Never send the user elsewhere to do a step, and never ask them to confirm what a page did.
- **Writes happen in the pages**, as outside the wizard; the shell writes nothing. Cancel stops and shows which steps were already saved. When the use case's Spec makes the flow one transaction, its inputs are gathered across the steps and written in one final step. A failed operation is shown on its step.
- **From the Specs, filtered by role.** The launcher's use cases and steps come from the Specs (the runtime's `GET /use-cases`, or generated at build time), never a hand-written list, and show only what the current role may perform; the server stays the authority.
- Each wizard is walked by a passing browser scenario, with a screenshot of each step.

## Impact on prototype

- When the prototype has pages (step 4), they include the use-case launcher and wizards, reading the use cases from the runtime's `GET /use-cases` (actors, preconditions, flow, operations, outcome), each step embedding the prototype's own page for it, the same way as in the built application. With no pages, the Workbench's Live use-case walkthrough plays this part.

## Audit

- Does each role have a use-case launcher listing exactly the use cases whose actors include it, read from the Specs, in plain words, and updated when the role changes?
- Does each use case a user performs have a wizard whose steps follow its Spec, each step embedding the application's own working page for it, inside the wizard?
- Does the wizard never send the user elsewhere to do a step, never ask the user to type or confirm what a step's page did, and move on only when the page signals it has done its part?
- Does Cancel show which steps were already saved, and does an all-or-nothing use case write only in its final step?
