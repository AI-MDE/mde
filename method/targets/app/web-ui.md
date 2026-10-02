---
type: target
id: web-ui
title: Web UI
---

# Web UI

What a good built user interface looks like, and how to check it: a **functional, usable, consistent** application that implements its page designs, not generic screens. Its design is governed by the [UI design](../design/ui-design.md) Target; this Target governs the built pages.

**You are the builder.** Build the design well within these rules; statements that something *must* hold, or *is a defect*, are hard guardrails, the rest is guidance to reason from.

There is one UI artifact, the **live page**. MDE has no separate hand-built mock-up tier: a prototype is the same live page rendered against a substitute data source when one is explicitly chosen ([data-source switch](../../features/prototyping/data-source-switch.md)).

## Applies when

- the work builds or changes pages, the application shell, navigation, or the login.

## Governs

The built pages, the application shell (header, navigation, login), and their behavior.

## Outputs

| Output | Where | When |
|---|---|---|
| Page | the web source, one module per page (for example `src/web/src/pages/<page>`) | per page |
| Operation surface | the page part that renders each entity operation | per role-permitted operation |
| Page screenshot | `evidence/tests/screenshots/` | per page |
| Login page and route guard | the application shell | when the application has roles or users |

## Features

Compiled from the Features that impact this Target (`impacts: [web-ui]`). Apply each one's *Impact on web-ui* section and its Checks to the outputs in scope.

- [Actionable controls](../../features/web-ui/actionable-controls.md): Every visible control does something — a button wired to nothing is a defect.
- [Annotations (reviewer feedback on live pages)](../../features/prototyping/annotations.md): Reviewer feedback attached to live page elements, persisted and re-displayed on reload, so a reviewer (or an AI) can leave contextual notes on the running prototype.
- [Application configuration contract](../../features/server/env-contract.md): Make application configuration explicit, discoverable and appropriate to the selected runtime.
- [Application start and health contract](../../features/server/app-start-contract.md): Start the required application components predictably and identify the result without disturbing unrelated processes.
- [Authentication](../../features/architecture/authentication.md): Establish and maintain the identity of the acting user when authentication is required.
- [Base-path routing — one model for dev and Apache deploy](../../features/web-ui/base-path-routing.md): Every web + API surface must run under a **configurable base-path folder** (e.g. `/<app>/`, `/<app>/api/`), not assume it owns the server root.
- [Carbon UI profile](../../features/web-ui/carbon-ui-profile.md): Provide coherent component and interaction guidance when IBM Carbon is the selected UI profile.
- [Configured data sources](../../features/prototyping/data-source-switch.md): Allow an explicitly selected environment or data source to be changed without rewriting page behavior.
- [Connected data presentation](../../features/web-ui/real-dataset.md): Render the scoped actual dataset and operation results rather than decorative placeholders.
- [Consistent access enforcement](../../features/architecture/shared-access-enforcer.md): Enforce declared permissions consistently across application entry points.
- [Design-system styling](../../features/web-ui/design-system-styling.md): Pages compose the project's shared design-system tokens/components rather than re-declaring shell/button/badge/table styling inline — so pages are visually consistent by construction.
- [Governed values from specs](../../features/web-ui/governed-values-from-specs.md): Any categorical/governed value a page shows or seeds — roles, statuses, enums, departments — uses the vocabularies defined in business specs, not invented alternatives.
- [Guided workflows](../../features/prototyping/guided-workflows.md): End-user task flows that step a user through the **existing live pages** in a defined order, with instructions and progress — they do **not** duplicate the app's screens.
- [Human date display (business dates, no raw ISO)](../../features/web-ui/date-display-format.md): When a page shows a **business date** — a calendar day the user cares about, such as a hire date, due date, start/end date, or review date — it presents it in a **human-readable** form, e.g. `Jan 15, 2025` (or the app's chosen locale/format), never the raw storage value like `2025-01-15T05:00:00.000Z` or `2025-01-15`.
- [Live-page navigation](../../features/web-ui/live-page-navigation.md): A built page demonstrates the workflow, not a static screen — real client-routing links between the app's pages, current page active.
- [Login page (login UI)](../../features/web-ui/dev-login-page.md): A **Login page** is the app's front door — the `/login` entry point and the route guard that sends un-logged-in traffic there.
- [Model-aligned sample data](../../features/prototyping/model-derived-data-pipeline.md): Provide connected fictional records that explain the model and support usable previews and tests.
- [Object identity and metadata presentation](../../features/web-ui/object-info-metadata.md): Expose useful identity, audit or provenance context when the user needs it.
- [Operations against data (not canned swaps)](../../features/web-ui/operations-against-data.md): A filter/sort/page operation performs over the actual result set and re-renders — replacing the table with a hardcoded row, or describing what *would* happen, is a fake.
- [Related-entity display (Display Label)](../../features/web-ui/reference-display.md): When a page shows **or captures** a **related entity** — the employee on an assignment, the customer on an order, the reviewer on a performance review — it uses that entity's **Display Label**, the human-readable label, not the raw technical `id` and not (by default) the Business Key.
- [Reusable live pages](../../features/web-ui/single-tier-live-page.md): Use the same working page implementation for prototyping and the application where appropriate.
- [Role / user switcher](../../features/prototyping/role-switcher.md): A header control to act **as a role**, and for person-scoped roles (those that view their own/their team's data) **as a specific seeded person**.
- [Row selection affordance (advisory)](../../features/web-ui/row-selection-affordance.md): Soft guidance on how a list row is selected.
- [Stable selectors](../../features/web-ui/stable-selectors.md): Important elements carry stable selectors or accessible labels — enabling both E2E test targeting and annotation targeting.
- [State Transition subpanel (governed lifecycle change)](../../features/web-ui/lifecycle-transition-control.md): Present lifecycle decisions deliberately and safely without prescribing one universal control shape.
- [UI catalog](../../features/ui-design/ui-catalog.md): The **panel inventory** — one row **per panel**, so the whole UI is visible in one place: every page, its canvas, and each panel within it (source, purpose, services).
- [UI execution screenshots](../../features/testing/ui-screenshots.md): Provide visual evidence of required UI scenario outcomes and failures.
- [UI operation coverage](../../features/ui-shared/operation-coverage.md): Show whether required user interactions are represented and work through the designed UI.
- [UI page patterns (bounded-first composition)](../../features/ui-design/ui-patterns.md): Give the AI a small, preferred pattern sandbox before it invents a custom page.
- [UI states (empty/loading/error/success)](../../features/web-ui/ui-states.md): Pages represent the states a real user hits — not just the happy populated view.
- [User profile in header (avatar, top-right)](../../features/web-ui/user-profile-header.md): Every page shows **who is acting** — a user-profile control at the **top-right** of the header, with an **avatar** and the user's display-label (name).

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
