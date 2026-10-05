---
type: verification-view
title: Verification — ui-design
---

# Verification — ui-design — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the ui-design target: these check blocks live
     HERE and nowhere else. targets/design\ui-design.md holds the
     generation behavior; targets/audit/ui-design.md holds the audit concerns. -->

### Page baseline recommendations  `[feature: page-defaulting]`

- Does each page serve a real scoped outcome, with the required operations covered and omissions visible, and no unnecessary pages or duplicate interactions?

### Role success factors and dashboards  `[feature: role-success-factors]`

- Does each role that owns outcomes state its Critical Success Factors, each with a measure defined from the model, a target, an at-risk threshold, and an action through a use case?
- Does every entity, attribute, state, and event a measure names exist in the requirements?
- Does each role with factors have a dashboard page with one panel per factor, showing value against target and status, and leading to the records behind it and the action?

### UI catalog  `[feature: ui-catalog]`

- Does the UI catalog list one row per panel, each matching a panel in its page's composition?
- Does the UI catalog name each page by its page id, give every page spec its rows, and give each route to one page (`mde verify`, UI row)?

### Actions and their target  `[feature: ui-design-actions-and-their-target]`

- Does every modifying action belong to a panel, resolve to a declared operation, and have one unambiguous target? Is it disabled when its required selection is missing, with no fallback to a first or default record, and is bulk partial-failure behavior declared?
- Is every terminal action scoped to the panel context it completes? Is `Profile` used only as a page pattern and `Tree` only as a panel type? Does every editing List declare its behavior?
- Are the required UI operations derived from the Specs, bound to the correct operations, roles, and record context, with non-UI exclusions marked?

### Diagrams  `[feature: ui-design-diagrams]`

- Does the navigation diagram agree with the pages' actual navigation?

### Maintenance  `[feature: ui-design-maintenance]`

- Does each page capture its structure at the depth its scope needs? With composition: does each canvas have a valid type and real panels, and each panel a resolvable source, type, purpose, placement, and services?
- Does every in-scope entity have a Maintenance panel, does each page maintain only its subject, and do Reference panels reach the target's own Maintenance page?
- Does the built page match its spec and pattern, with real states, and no create, edit, or delete controls for an entity it only references?

### Operation coverage  `[feature: ui-design-operation-coverage]`

- Does every action that changes or fetches data name its `entity.op`, and is every permitted entity operation offered on a page or listed under the UI catalog's "Operations without a page" (`mde verify`, UI row)?

### UI page patterns (bounded-first composition)  `[feature: ui-patterns]`

- Does every page select one preferred pattern (no more than two composed unless the use case requires more), or document why `Custom` is needed?

### Use-case wizards  `[feature: use-case-wizards]`

- Does each role have a use-case launcher listing exactly the use cases whose actors include it, read from the Specs and updated when the role changes?
- Does each use case a user performs have a wizard whose steps follow its Spec (choose a subject meeting the preconditions, enter its inputs, review, act through its declared operations, show the outcome), with each step reusing an existing page, panel, or component?
- Does the wizard write nothing before its Act step, show a failed operation's message on that step, and keep entered values on Back?
