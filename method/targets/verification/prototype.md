---
type: verification-view
title: Verification — prototype
---

# Verification — prototype — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the prototype target: these check blocks live
     HERE and nowhere else. targets/app\prototype.md holds the
     generation behavior; targets/audit/prototype.md holds the audit concerns. -->

### Industry patterns  `[feature: industry-patterns]`

- Was the catalog consulted for the domain, and is the pattern and variant used (or that none matched, or that it could not be reached) recorded in the Domain's `## Industry patterns`?
- Is every concept taken from a pattern one the business needs, named in the business's own words?
- Are the pattern's modeling questions that the requirements do not answer open Questions, each with a default?

### Prototype in four visuals  `[feature: prototype]`

- Were the use-case and logical data model diagrams rendered from the current requirements, shown, and confirmed before data was written?
- Does each primary entity have a data profile and connected, fictional sample data in the runtime's JSON data, browsable from its list to a record and its related records?
- Does the navigation diagram cover the page set, with an entry for each role?
- For role-based behavior: is each entity's Authorization written as the operation-by-role table (prose authorization is not enforced)?
- When pages were generated: was the frontend generated from the agreed page set, in the stack's frontend technology and UI profile (or plain pages when none is chosen), calling only the runtime's API from the Workbench's root, with the role and the application (`folder`) on every request, both addresses from configuration? Does the App area's `mde:start` start it, with its address declared, so the Workbench's App view starts and opens it?
- Was each step shown to the user and confirmed before the next began, and does the prototype contain no backend code, SQL, or migrations?
