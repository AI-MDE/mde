---
type: target
id: ui-design
title: UI design
---

# UI design

What a good user interface design looks like, and how to check it: a **functional, usable, consistent** application. Its shape is defined by the [Page](../../metamodel/design/page.md) and [UI Catalog](../../metamodel/design/ui-catalog.md) concepts; the built interface is checked by the [web UI](../app/web-ui.md) Target.

**You are the designer.** Design the pages yourself within these rules; do not wait to be handed a layout or pattern. Guidance here is for you to reason from and adapt to the case; statements that something *must* hold, or *is a defect*, are hard guardrails.

## Applies when

- the work designs pages, their composition, or the UI catalog;
- the work designs navigation, or how the required operations are covered by the UI.

## Governs

[Page](../../metamodel/design/page.md), [UI Catalog](../../metamodel/design/ui-catalog.md), and the [Navigation Diagram](../../metamodel/design/navigation-diagram.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Page | `specs/design/pages/<page>.md` | per page |
| UI catalog | `specs/design/ui-catalog.md` | always |
| Navigation diagram | `docs/diagrams/` | with the first pages |

## Features

Compiled from the Features that impact this Target (`impacts: [ui-design]`). Apply each one's *Impact on ui-design* section and its Checks to the outputs in scope.

- [Business transaction analysis](../../features/business-requirements/business-transaction-analysis.md): Confirm that a use case expresses a real business objective and a coherent business interaction rather than a generic record operation.
- [Carbon UI profile](../../features/web-ui/carbon-ui-profile.md): Provide coherent component and interaction guidance when IBM Carbon is the selected UI profile.
- [Live-page navigation](../../features/web-ui/live-page-navigation.md): A built page demonstrates the workflow, not a static screen — real client-routing links between the app's pages, current page active.
- [Object identity and metadata presentation](../../features/web-ui/object-info-metadata.md): Expose useful identity, audit or provenance context when the user needs it.
- [Page baseline recommendations](../../features/ui-design/page-defaulting.md): Recommend a useful initial page set from actual users, business outcomes, entities and use cases.
- [Required-operation UI coverage (§7)](../../features/testing/required-operation-ui-coverage.md): Design coverage proves a required operation is **rendered**; this proves it **works** — every role-permitted operation a page part renders has a UI/E2E scenario that performs it.
- [Reusable live pages](../../features/web-ui/single-tier-live-page.md): Use the same working page implementation for prototyping and the application where appropriate.
- [UI catalog](../../features/ui-design/ui-catalog.md): The **panel inventory** — one row **per panel**, so the whole UI is visible in one place: every page, its canvas, and each panel within it (source, purpose, services).
- [UI operation coverage](../../features/ui-shared/operation-coverage.md): Show whether required user interactions are represented and work through the designed UI.
- [UI page patterns (bounded-first composition)](../../features/ui-design/ui-patterns.md): Give the AI a small, preferred pattern sandbox before it invents a custom page.

## Rules

### MDE and the UI profile

MDE decides page purpose, pattern, canvas intent, panel sources, selection, relationships, actions, terminal scope, rules, and business effects. The selected UI profile (from the stack) decides standard component behavior, layout mechanics, responsive rules, accessibility, states, action hierarchy, and visual tokens.

### Actions and their target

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

### Maintenance

- Every entity in scope has at least one Maintenance panel: the canonical place it is maintained. Reference panels show context and `Open` that page when full maintenance is needed.
- A page maintains only its **subject**, the entity its task is about. Every other entity it touches is supporting: a Reference panel limited to `Select`, `Filter`, and `Open`, **never** a Maintenance panel with `Edit`, `Operate`, or create, update, delete, or status-change operations.
- A workflow or task canvas exposes only the maintenance its task needs; it never becomes a general editing surface for the lookups it consumes. If the task needs a supporting entity to exist first, the user creates it on that entity's own page and returns.
- A supporting entity with no page of its own is a **missing page**, not a licence to add its editing to the page that references it.

### The built page

A built page realizes its spec with real behavior: usable labels, validation, and the loading, empty, error, success, and access-denied states that apply. It is never a generic placeholder screen, and it preserves the declared panel sources, selection, relationships, action targets, terminal scope, and business results, even when imitating a visual reference.

### Diagrams

Create the navigation diagram with the first page designs, and update it whenever a page or navigation action is added, renamed, or removed. It must agree with the pages' actual client-side navigation.

## Checks

- Does each page capture its structure at the depth its scope needs? With composition: does each canvas have a valid type and real panels, and each panel a resolvable source, type, purpose, placement, and services?
- Does every modifying action belong to a panel, resolve to a declared operation, and have one unambiguous target? Is it disabled when its required selection is missing, with no fallback to a first or default record, and is bulk partial-failure behavior declared?
- Is every terminal action scoped to the panel context it completes? Is `Profile` used only as a page pattern and `Tree` only as a panel type? Does every editing List declare its behavior?
- Does every in-scope entity have a Maintenance panel, does each page maintain only its subject, and do Reference panels reach the target's own Maintenance page?
- Does the built page match its spec and pattern, with real states, and no create, edit, or delete controls for an entity it only references?
- Does the navigation diagram agree with the pages' actual navigation?
- Do the outputs pass the Checks of each Feature above that applies to them?
