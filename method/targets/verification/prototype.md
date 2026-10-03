---
type: verification-view
title: Verification — prototype
---

# Verification — prototype — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the prototype target: these check blocks live
     HERE and nowhere else. targets/app\prototype.md holds the
     generation behavior; targets/audit/prototype.md holds the audit concerns. -->

### Prototype in four visuals  `[feature: prototype]`

- Were the use-case and logical data model diagrams rendered from the current requirements, shown, and confirmed before data was written?
- Does each primary entity have a data profile and connected, fictional sample data in the runtime's JSON data, browsable from its list to a record and its related records?
- Does the navigation diagram cover the page set, with an entry for each role?
- Was the frontend generated from the agreed page set, in the stack's frontend technology and UI profile (or plain pages when none is chosen), calling only the runtime's API, with the role sent on every request?
- Was each step shown to the user and confirmed before the next began, and does the prototype contain no backend code, SQL, or migrations?
