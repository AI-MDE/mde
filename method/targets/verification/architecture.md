---
type: verification-view
title: Verification — architecture
---

# Verification — architecture — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the architecture target: these check blocks live
     HERE and nowhere else. targets/design\architecture.md holds the
     generation behavior; targets/audit/architecture.md holds the audit concerns. -->

### Conformance  `[feature: architecture-conformance]`

- Does the code conform to the layers, dependency direction, and boundaries, with every deviation recorded as an exception?

### Content  `[feature: architecture-content]`

- Does the architecture reference the selected stack and keep its concerns separate?
- Is each decision traceable to business needs, and is each technology choice resolved, supported, and consistent with it?

### Diagrams  `[feature: architecture-diagrams]`

- Does the architecture diagram show every layer and component the application has, and only those?
- Does the interaction diagram show every layer of the architecture diagram, communicating as the code does (the same calls, requests, events, and order), including the paths that change the outcome?
- Does each diagram live in the `diagrams/` folder of the section it depicts, and agree with the Specs it shows?

### Resolve selections into Specs  `[feature: architecture-resolve-selections-into-specs]`

- Are the selections from `mde init` resolved into decisions, and are the Targets in scope recorded?
- Does the architecture diagram show the components and dependencies the specifications decide, and agree with them?
