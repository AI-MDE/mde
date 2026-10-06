---
type: verification-view
title: Verification — application-design
---

# Verification — application-design — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the application-design target: these check blocks live
     HERE and nowhere else. targets/design\application-design.md holds the
     generation behavior; targets/audit/application-design.md holds the audit concerns. -->

### Aspect realization  `[feature: application-design-aspect-realization]`

- Does the design cover the scoped normal, alternate, and failure behavior?
- For each required aspect: is the mechanism specified, and is its support in the stack checked rather than assumed?
- Is each capability design index a thin set of references rather than a copy of the detail?

### Use-case realization  `[feature: application-design-use-case-realization]`

- Are actor context, rule enforcement, transaction boundaries, and waits resolved where relevant?

### Verifying requirements and design  `[feature: application-design-verifying-requirements-and-design]`

- Can each in-scope rule be evaluated from business objects through the model, and each in-scope use case be performed end to end from the specifications?

### What design does  `[feature: application-design-what-design-does]`

- Do operation, API, UI, storage, and integration contracts agree?

### Design decisions log  `[feature: design-decisions-log]`

- Are significant decisions recorded with their rationale and alternatives?

### Design in catalog terms  `[feature: design-in-catalog-terms]`

- Does every capability design apply only terms the catalog defines, each to what it applies to and with only its options, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?
- Is there no design prose left outside the catalog's meanings and the design decisions, and no term defined twice under two names?

### Engineering for reuse  `[feature: engineering-for-reuse]`

- Does every term a built capability applies have an `implementedBy` that exists, and no term a second implementation (`mde verify`, Reuse row)?
- Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?

### Meaningful sample and seed data  `[feature: meaningful-seed-data]`

- Does seed data preserve relationships and constraints, load repeatably, and leave operational records alone?

- Does sample data exist for the scope, connected, realistic, consistent with the model, with rejection inputs kept apart, and loadable as documented?

### Traceability to business specs  `[feature: traceability-to-business-specs]`

- Does each design artifact actually mirror the requirement it cites, does every in-scope requirement have a design counterpart, and is logic in the right layer? Report the design as grounded, or name the drift.
