---
type: target
id: ui-design
title: UI design
applies_when:
  - the work designs pages, their composition, or the UI catalog
  - the work designs navigation, or how the required operations are covered by the UI
---

# UI design

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good user interface design looks like, and how to check it: a **functional, usable, consistent** application. Its shape is defined by the [Page](../../metamodel/design/page.md) and [UI Catalog](../../metamodel/design/ui-catalog.md) concepts; the built interface is checked by the [web UI](../app/web-ui.md) Target.

**You are the designer.** Design the pages yourself within these rules; do not wait to be handed a layout or pattern. Guidance here is for you to reason from and adapt to the case; statements that something *must* hold, or *is a defect*, are hard guardrails.

It governs: [Page](../../metamodel/design/page.md), [UI Catalog](../../metamodel/design/ui-catalog.md), and the [Navigation Diagram](../../metamodel/design/navigation-diagram.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Page | `specs/design/pages/<page>.md` | per page |
| UI catalog | `specs/design/ui-catalog.md` | always |
| Navigation diagram | `specs/design/diagrams/navigation.md` | with the first pages |

## Composed behavior

### Page baseline recommendations  `[feature: page-defaulting]`

Understand the purpose, actors, inputs, actions and navigation before choosing patterns. Entity list/detail, parent-child, task, matching and dashboard pages are candidates, not a mandatory one-page-per-entity formula. Reuse existing pages and record the chosen baseline in Design.

### Role success factors and dashboards  `[feature: role-success-factors]`

- Each role with Critical Success Factors has a dashboard page ([Page](../../metamodel/design/page.md), Canvas `Dashboard`), its starting page after sign-in unless the Design says why not.
- One panel per factor, in the role's order of importance: the measure's current value against its target, its status (on target, at risk, missed) shown by more than colour alone, and its trend over the measure's period when the business needs to see the direction.
- Each panel leads to where the role acts: the records behind the measure (the list, filtered to those that put it at risk) and the factor's action. A panel the role can only look at is a report, not a dashboard panel.
- A dashboard shows only that role's factors and the work waiting for it; it is not a catalogue of every count the data allows. Roles that share factors may share a dashboard.

### UI catalog  `[feature: ui-catalog]`

One row per panel, never one per page: a page with three panels is three rows, its page-level columns repeated. Each row matches a panel in its page's composition. It is the single place to see every panel and whether it maintains or references its source.

### Actions and their target  `[feature: ui-design-actions-and-their-target]`

- Every modifying action belongs to one panel, resolves to a declared operation, and has exactly one target, derived from its panel context:

  | Panel context | Action target |
  |---|---|
  | In-place list edit | the row being edited |
  | Detail reached by `Selected` | the record selected in the source panel |
  | Routable profile or detail | the record identified by the route |
  | Add form or editor | the new draft owned by that panel |
  | Modal form or editor | the draft or record the modal was opened for |
  | Bulk list action | the checked record set |

- Where a selection is required, no selection means the dependent panel is empty or disabled and its modifying actions are disabled. It **must never** fall back to the first or a default record.
- Bulk actions state their partial-failure behavior.
- An action is terminal only for its declared panel context, never automatically for the page: `Cancel` may end `Add` or `Edit`, `Approve` or `Reject` may end a review; search, filter, select, open, and navigation continue or change context.
- An editing List panel declares one of the two List behaviors (navigate to edit, or edit in the row). One that offers `Edit` but declares neither is **incomplete**: resolve it before building.
- A lifecycle state change is part of `Edit`, committed by Save; `Operate` is for use-case actions only.

### Diagrams  `[feature: ui-design-diagrams]`

Create the navigation diagram with the first page designs, and update it whenever a page or navigation action is added, renamed, or removed. It must agree with the pages' actual client-side navigation.

### Maintenance  `[feature: ui-design-maintenance]`

- Every entity in scope has at least one Maintenance panel: the canonical place it is maintained. Reference panels show context and `Open` that page when full maintenance is needed.
- A page maintains only its **subject**, the entity its task is about. Every other entity it touches is supporting: a Reference panel limited to `Select`, `Filter`, and `Open`, **never** a Maintenance panel with `Edit`, `Operate`, or create, update, delete, or status-change operations.
- A workflow or task canvas exposes only the maintenance its task needs; it never becomes a general editing surface for the lookups it consumes. If the task needs a supporting entity to exist first, the user creates it on that entity's own page and returns.
- A supporting entity with no page of its own is a **missing page**, not a licence to add its editing to the page that references it.

### Operation coverage  `[feature: ui-design-operation-coverage]`

Derive the required UI operations from the users, use cases, and declared entity operations that need a UI, not from the pages that happen to exist. Map each to a page action and its semantic binding, against the declared access and lifecycle policy. A non-UI or system operation is marked explicitly not applicable, so an intentional exclusion is distinguishable from a missing action.

### The built page  `[feature: ui-design-the-built-page]`

A built page realizes its spec with real behavior: usable labels, validation, and the loading, empty, error, success, and access-denied states that apply. It is never a generic placeholder screen, and it preserves the declared panel sources, selection, relationships, action targets, terminal scope, and business results, even when imitating a visual reference.

### The page set  `[feature: ui-design-the-page-set]`

Understand the purpose, actors, inputs, actions, and navigation before choosing pages. Recommend a page set from the actual users, business outcomes, entities, and use cases: entity list and detail, parent and children, task, matching, and dashboard pages are candidates, not a one-page-per-entity formula. Reuse existing pages, avoid unnecessary pages and duplicate interactions, and record the chosen set in Design.

### UI page patterns (bounded-first composition)  `[feature: ui-patterns]`

Patterns are proven page shapes, not a substitute for business analysis: the use case supplies the purpose, subject, context, business objects, rules, and outcome; the pattern supplies the shape.

- Record purpose, subject, primary transaction, entry context, and success outcome before choosing a pattern.
- Choose one preferred pattern as the foundation; compose no more than two unless the use case requires more.
- Adapt panels and placement without breaking the pattern's meaning.
- Use `Custom` only when no preferred pattern can satisfy the documented task, and record the unmet need and the reason.
- A visual reference (a screenshot, an image in `specs/design/`) never overrides the page's business bindings or relationships.

MDE decides page purpose, pattern, canvas intent, panel sources, selection, relationships, actions, terminal scope, rules, and business effects. The selected UI profile (from the stack) decides standard component behavior, layout mechanics, responsive rules, accessibility, states, action hierarchy, and visual tokens.

### Use-case wizards  `[feature: use-case-wizards]`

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

## Validation checks

See `targets/verification/ui-design.md` — the checks for this target compile there, not here.
