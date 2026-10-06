---
type: verification-view
title: Verification — prototype
---

# Verification — prototype — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the prototype target: these check blocks live
     HERE and nowhere else. targets/app\prototype.md holds the
     generation behavior; targets/audit/prototype.md holds the audit concerns. -->

### ABEs  `[feature: business-requirements-abe]`

- Is every entity in an ABE folder under its home capability, with exactly one Primary Entity per ABE (the spec named after the folder), and entity names unique across the application?
- Does each Primary Entity's spec state the ABE's purpose, its cross-entity rules, and (when it has more detail than one level) its `## Levels`, and are only the entities at the application's level specified?
- Does every entity list its relationships as the table, each row with Role, Cardinality, Kind, and Cascade?
- Does each capability's overview list the ABEs it uses, its own first?

### Industry patterns  `[feature: industry-patterns]`

- Was the catalog consulted for the domain, and is the pattern and variant used (or that none matched, or that it could not be reached) recorded in the Domain's `## Industry patterns`?
- Is every concept taken from a pattern one the business needs, named in the business's own words?
- Are the pattern's modeling questions that the requirements do not answer open Questions, each with a default?

### Prototype in four visuals  `[feature: prototype]`

- Were the use-case diagram, the conceptual data model, and each ABE's logical data model rendered from the current requirements, shown, and confirmed before data was written?
- Does each primary entity have a data profile and connected, fictional sample data in the runtime's JSON data, browsable from its list to a record and its related records?
- Does the navigation diagram cover the page set, with an entry for each role?
- For role-based behavior: is each entity's Authorization written as the operation-by-role table (prose authorization is not enforced)?
- When pages were generated: was the frontend generated from the agreed page set, in the stack's frontend technology and UI profile (or plain pages when none is chosen), calling only the runtime's API from the Workbench's root, with the role and the application (`folder`) on every request, both addresses from configuration? Does the App area's `mde:start` start it, with its address declared, so the Workbench's App view starts and opens it?
- Was each step shown to the user and confirmed before the next began, and does the prototype contain no backend code, SQL, or migrations?

### Use-case wizards  `[feature: use-case-wizards]`

- Does each role have a use-case launcher listing exactly the use cases whose actors include it, read from the Specs and updated when the role changes?
- Does each use case a user performs have a wizard whose steps follow its Spec (choose a subject meeting the preconditions, enter its inputs, review, act through its declared operations, show the outcome), with each step reusing an existing page, panel, or component?
- Does the wizard write nothing before its Act step, show a failed operation's message on that step, and keep entered values on Back?
