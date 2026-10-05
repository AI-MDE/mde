---
type: target
id: web-ui
title: Web UI
applies_when:
  - the work builds or changes pages, the application shell, navigation, or the login
---

# Web UI

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good built user interface looks like, and how to check it: a **functional, usable, consistent** application that implements its page designs, not generic screens. Its design is governed by the [UI design](../design/ui-design.md) Target; this Target governs the built pages.

**You are the builder.** Build the design well within these rules; statements that something *must* hold, or *is a defect*, are hard guardrails, the rest is guidance to reason from.

There is one UI artifact, the **live page**. MDE has no separate hand-built mock-up tier: a prototype is the same live page rendered against a substitute data source when one is explicitly chosen ([data sources](../../features/prototyping/data-source-switch.md)).

It governs: The built pages, the application shell (header, navigation, login), and their behavior.

## Outputs

| Output | Where | When |
|---|---|---|
| Page | the web source, one module per page (for example `src/web/src/pages/<page>`) | per page |
| Operation surface | the page part that renders each entity operation | per role-permitted operation |
| Page screenshot | `evidence/tests/screenshots/` | per page |
| Login page and route guard | the application shell | when the application has roles or users |

## Composed behavior

### Actionable controls  `[feature: actionable-controls]`

- Every visible control does something: actionable, disabled with an explanation, or replaced by a clear placeholder message. Filters and search visibly update the data; tabs, dialogs, confirmations, toasts, and inline validation respond; rule-bearing UI shows its warnings and errors.

### Annotations (reviewer feedback on live pages)  `[feature: annotations]`

Built whenever there is a user interface (no one has to ask for a "prototype"), and mounted only behind a development flag in configuration (for example `MDE_DEV_TOOLS`), absent from a production build. None of them is authentication or access control.

- **Annotations**: reviewers attach notes to live page elements, persisted and shown again on reload. The mechanism is domain-agnostic, so it ships as a library copied into the application once (never regenerated per project): its bridge script is copied to the served web public folder and loaded by the shell, and its router is mounted on the real application server, called at a relative `/api/annotations`, never through a substitute data source, and stored in one file. Notes find their element by `id`, then `data-testid`, then DOM path, which is why stable selectors matter. An end-to-end test proves it: the embedded application completes the Workbench handshake (`mde-wb-hello`, then `mde-app-ready`), enters annotate mode, clicks an element, and a note is posted and found again on reload. Without the bridge, the router, or a passing test, annotations are not delivered.

### Configured data sources  `[feature: data-source-switch]`

Pages use the resolved data-access boundary and configured endpoints, so changing a supported environment needs configuration, never page rewrites, and operation and error contracts stay the same across environments. A real backend is the normal source, prototype included; never infer that a backend is available from a file name, or substitute a fake data source silently. A substitute, when explicitly chosen, is visible and records what it cannot verify. The same coherent [sample data](../../features/persistence/meaningful-seed-data.md) loads through the selected source, repeatably, apart from operational data.

### Human date display (business dates, no raw ISO)  `[feature: date-display-format]`

- Business dates (hire, due, start, end, review, effective) are shown human-readable (for example `Jan 15, 2025`), formatted by one shared helper, never as raw ISO; storage and transport stay ISO. System timestamps (`createdAt`, `updatedAt`, audit times) are not business dates and may be shown as date-time or relative time.

### Design-system styling  `[feature: design-system-styling]`

- Pages compose the design system's shared components and tokens (`specs/design/ui-design-system.md`) rather than re-declaring styling inline. The UI profile comes from the selected stack (for example [Carbon](../../stacks/carbon-ui.md)); project visual references in `specs/design/` specialize it without replacing it or the page spec.

### Login page (login UI)  `[feature: dev-login-page]`

When the application has roles or users, it has a `/login` page and one shared route guard, generated (never a shipped authentication library). Both follow the mode the server reports, never the page's own build flags:

| Server-reported mode | Front door | The guard checks |
|---|---|---|
| **no-auth** (no mechanism) | a picker of the seeded people | that an acting user is selected (a UX gate) |
| **bypassed** (real mechanism, development flag on) | the same picker, with a persistent visible bypass indicator | a server-validated session |
| **real** | a username and password form | a server-validated session |

- The picker lists the seeded people (from the roles and seed data) by display label and role. In no-auth it sets client identity state; in bypassed mode the selection is sent to the server, which issues a real session. Never collapse the two: a bypassed application setting browser-only identity is a defect.
- In real mode, a failed attempt shows the server's generic failure and sets no identity, and the picker is absent from the production bundle.
- Any route other than `/login` redirects there without an acting identity, then continues to the requested page. Once a real mechanism is on, a `401` from any call returns to `/login`, and sign out invalidates the session on the server before clearing client state.
- Turning authentication on is additive: the picker, the seeded people, and the guard survive; only where identity comes from changes.
- Tests log in through the page (or a documented shortcut establishing the same identity), using stable selectors for the chooser, the fields, and submit.

### Governed values from specs  `[feature: governed-values-from-specs]`

- Every categorical value a page shows or seeds (roles, statuses, enumerations, departments) resolves to a value defined in the requirements; free text, names, and dates may be fictional.

### Guided workflows  `[feature: guided-workflows]`

- When the UI renders a workflow (a guide, rail, wizard, or stepper), it has one step per stage of the capability's workflow, in order and with matching labels; a stage with no page yet is reported as a gap, never dropped, merged, or renamed.

- **Guided workflows**: for each capability whose workflow defines stages, a guided tour stepping the user through the existing live pages in order, with instructions and progress, deriving from the workflow and its use cases and routing into the live pages, never re-implementing them. Built from a workflow catalog, with a `/workflows` library and an active-step rail on the live pages.

### State Transition subpanel (governed lifecycle change)  `[feature: lifecycle-transition-control]`

A lifecycle change (an operation of kind `lifecycle`) appears through a `StateTransition` subpanel owned by the action that proposes or commits it, showing the current state, only the valid reachable new states or decisions, the impact, and the rules (guards, permissions, validation, blocking conditions), drawn from the entity's lifecycle and operations.

- **Edit with state**: when state is one field of a broader record edit, the panel's Save commits it with the other edits.
- **Terminal decision**: Submit, Approve, Reject, Cancel, Acknowledge, Reopen, and similar decisions may commit as a named action after the required review or confirmation, ending only their panel context.

The page spec declares which model applies; never both. Abandoning the context discards the proposed change. Use-case operations that are not lifecycle changes stay ordinary `Operate` actions.

### Live-page navigation  `[feature: live-page-navigation]`

- Each page has real client-routing links to the catalog's primary pages, with the current page active and every target existing; a decorative menu with dead links does not count. Navigation agrees with the UI catalog and the navigation diagram.

### Object identity and metadata presentation  `[feature: object-info-metadata]`

- Object metadata (identity, audit, provenance) is shown where the users' tasks need it, accurately and access-controlled; technical identifiers stay stable for navigation and tests but distinct from business labels; secrets and internal paths are never exposed.

### Operations against data (not canned swaps)  `[feature: operations-against-data]`

- A persisting control (Save, Create, Submit, approve, a use-case operation) performs a real, data-backed operation: a concrete API method and route, the payload it sends, a route, service, and repository path behind it, and optimistic version handling where the entity is versioned. A button that only changes component state, or posts to nothing, is a placeholder even though the screen changes; only the in-progress edit before Save is local state. Before the real API exists, a prototype still goes through the data path to its substitute.
- Each modifying control acts on the object its owning panel declares (inline row, selected record, route record, draft, checked set), is disabled when its required selection is absent, never falls back to a first or default record, and ends only its declared panel context. Bulk controls surface partial successes and failures.
- Filter, sort, and paging operate on the actual result set: a matching query returns fewer but non-zero rows containing the term, a non-matching one returns zero. A canned row or a sentence describing the result is a fake.

Drive the running application in a browser, and for each mutating control click it, then read the result back after a reload, and look for the matching request in the server log. A change that vanishes on reload, or leaves no server activity, is a placeholder; a control that always affects the same record whatever is selected is mis-wired. Exercise each page's full set of operations: a page that renders its list and detail but silently omits create, edit, or a declared action is partial. Log in as users of different roles and confirm requests carry the identity, the server attributes them, and role-scoped behavior differs; with a real mechanism, confirm protected endpoints refuse without a session and a request replayed after sign-out is rejected.

### Connected data presentation  `[feature: real-dataset]`

- Pages read records through the selected data source and render the actual dataset with meaningful labels and relationships; a substitute data source is used only by explicit choice, with its limits visible, and never proves the real backend works.

### Related-entity display (Display Label)  `[feature: reference-display]`

- A related entity is shown by its **display label** (the property with role `display-label`, possibly derived, such as first and last name), never its technical id; a unique property appears only when it is the display label or to disambiguate. A form field that sets a reference is a selection control listing the related entity by display label, labelled by the entity (`Employee`, not `Employee ID`), submitting the id behind the scenes; never a text field for a raw id.
- So the page never needs a second lookup, every API response that returns a referencing resource (list, read, create, and update) carries the display label: the repository joins the referenced table and aliases its display label, and a create or update that already fetched the related entity returns it. A `row.employeeName ?? row.employeeId` fallback in the UI is the tell.

### Role / user switcher  `[feature: role-switcher]`

- **Role and user switcher**: a header control (inside the user-profile menu) to act as a role and, for roles scoped to their own or their team's data, as a specific seeded person; generated from the roles in the requirements and a role-to-navigation map. Navigation filtering by role is a soft view filter: every route stays reachable. Omitted when the project has no roles.

### Row selection affordance (advisory)  `[feature: row-selection-affordance]`

- Advice, not a rule: where clicking a row selects it, with a visible hover and selected state, a per-row Select button is redundant chrome; add one only when selecting and opening are genuinely different, and keep the distinction keyboard-accessible.

### Reusable live pages  `[feature: single-tier-live-page]`

- A page works the same in the prototype and the application; prototype status describes maturity, not a separate screen to replace later.

### Stable selectors  `[feature: stable-selectors]`

- Important elements carry stable selectors or accessible labels (`id` or `data-testid` first), which UI tests and annotations both rely on.

### UI states (empty/loading/error/success)  `[feature: ui-states]`

- Empty, loading, error, success, and access-denied states are represented where relevant, each reachable and rendered.

### Use-case wizards  `[feature: use-case-wizards]`

- **From the Specs, not copied.** The launcher's use cases, their actors, and their steps come from the use-case Specs: read at run time (from the MDE runtime's `GET /use-cases`) or generated from the Specs at build time. A hand-written list of use cases in the page is not allowed: it drifts from the Specs.
- **Filtered by role.** The launcher shows the use cases the current user's role may perform, and updates when the role changes (a role switch in a prototype, a sign-in in the application). Each step enforces the same authorization as the page it reuses; the server is the authority, the filter is a convenience.
- **Reused, not duplicated.** Each step renders the existing list, detail, or form component, configured for the step (a list filtered to the precondition's state), never a copy of its markup.
- **Behavior.** The wizard shows its steps and the current one; Back keeps what was entered; Cancel leaves no change behind; nothing is written before the Act step. A failed operation is shown on the Act step with the server's message, and the user can correct and retry. Finishing goes to the Outcome step and from there to the record's page.

### User profile in header (avatar, top-right)  `[feature: user-profile-header]`

- The shell shows who is acting: a user-profile control at the top right of the header on every page (in the shell, not per page), with an avatar (image, or initials as fallback) and the user's display label, and a menu with sign out and, where the role switcher applies, switch user. It shows the current identity; it is not authentication.

## Validation checks

See `targets/verification/web-ui.md` — the checks for this target compile there, not here.
