---
type: verification-view
title: Verification — web-ui
---

# Verification — web-ui — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the web-ui target: these check blocks live
     HERE and nowhere else. targets/app\web-ui.md holds the
     generation behavior; targets/audit/web-ui.md holds the audit concerns. -->

### Actionable controls  `[feature: actionable-controls]`

- Is every visible control wired: actionable, disabled with an explanation, or a clear placeholder?

### Annotations (notes on pages and records, for end users)  `[feature: annotations]`

- When the application declares `annotations`: can a user annotate an element and a record, see the notes again after reloading, share one, and resolve it; does a note whose element is gone show as detached?
- Does the API follow the interface, and does a user never receive a note on a page or record they cannot view?
- Are notes stored in the application's own database through a migration, and do the ports come from the application's own sign-in and authorization?

### Bookmarks (a user's quick access to records)  `[feature: bookmarks]`

- Does every bookmarkable entity's record page have the toggle, and does the Bookmarks list show the user's own bookmarks by label, leading to each record?
- Is a record the user can no longer see shown as unavailable, without revealing its label, and is the API refused for an entity without the `bookmark` aspect?
- Are bookmarks stored per user in the application's database through a migration?

### Configured data sources  `[feature: data-source-switch]`

- Do pages use the configured data source, with any substitute explicit and its limits recorded?

### Human date display (business dates, no raw ISO)  `[feature: date-display-format]`

- Are business dates human-formatted by one shared helper, with storage and transport in ISO?

### Design-system styling  `[feature: design-system-styling]`

- Is styling composed from the design system and the stack's UI profile rather than re-declared inline?

### Login page (login UI)  `[feature: dev-login-page]`

- With roles or users: is there a `/login` page and one shared guard following the server-reported mode, with a server-validated session once a mechanism is on, a visible bypass indicator, no picker in a real production bundle, and server-side sign out?

### Governed values from specs  `[feature: governed-values-from-specs]`

- **Governed values:** Does every categorical value used downstream resolve to one defined in the requirements?

### Guided workflows  `[feature: guided-workflows]`

- Do guided workflows, behind the development flag, follow the workflow's stages in order and route into the live pages, with missing stages reported as gaps?

### State Transition subpanel (governed lifecycle change)  `[feature: lifecycle-transition-control]`

- Does every lifecycle change go through a `StateTransition` subpanel showing current state, valid outcomes, impact, and rules, committed by the one declared model?

### Live-page navigation  `[feature: live-page-navigation]`

- Does each page link to the primary pages with real routing, agreeing with the UI catalog and the navigation diagram?

### Object identity and metadata presentation  `[feature: object-info-metadata]`

- Is object metadata shown where tasks need it, accurate and access-controlled, with no secrets or internal paths exposed?

### Operations against data (not canned swaps)  `[feature: operations-against-data]`

- Is every visible control wired, does every persisting control call a real route with a payload backed by the data path, and does every modifying control act on its panel's declared object, disabled without its selection, never on a default record?
- Do filter, sort, and paging operate on the real result set?

- Driven in a browser: does every mutating control persist across reload with a matching server request, does each page offer all its intended operations, and does identity reach the server and change role-scoped behavior?

### Connected data presentation  `[feature: real-dataset]`

- Do pages render the actual dataset through the selected data source, with any substitute explicit and its limits visible?

### Related-entity display (Display Label)  `[feature: reference-display]`

- Do categorical values come from the requirements, are references shown and chosen by display label (with API responses carrying it, through a repository join), and are business dates human-formatted by one helper?

### Role / user switcher  `[feature: role-switcher]`

- Is the role switcher present when the project has roles, only behind the development flag, with every route still reachable?

### Row selection affordance (advisory)  `[feature: row-selection-affordance]`

- Where a row click selects, is a per-row Select button present only when selecting and opening genuinely differ?

### Reusable live pages  `[feature: single-tier-live-page]`

- Is each page one live page, the same in the prototype and the application?

### Stable selectors  `[feature: stable-selectors]`

- Do important elements carry stable selectors or accessible labels?

### UI states (empty/loading/error/success)  `[feature: ui-states]`

- Are empty, loading, error, success, and access-denied states represented where relevant?

### Use-case wizards  `[feature: use-case-wizards]`

- Does each role have a use-case launcher listing exactly the use cases whose actors include it, read from the Specs and updated when the role changes?
- Does each use case a user performs have a wizard whose steps follow its Spec (choose a subject meeting the preconditions, enter its inputs, review, act through its declared operations, show the outcome), with each step reusing an existing page, panel, or component?
- Does the wizard write nothing before its Act step, show a failed operation's message on that step, and keep entered values on Back?

### User profile in header (avatar, top-right)  `[feature: user-profile-header]`

- Does the shell show the acting user top right on every page, with sign out?

### Web UI checks across Features  `[feature: web-ui-checks]`

- Are empty, loading, error, success, and access-denied states represented, styling composed from the design system and the stack's UI profile, and important elements given stable selectors?
- Does each page link to the primary pages with real routing, does any rendered workflow match its stages, and does the shell show the acting user top right with sign out?
- Are the role switcher and guided workflows present when they apply and only behind the development flag? Do guided workflows follow the workflow's stages and route into the live pages?
