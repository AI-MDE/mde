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

### Resolve selections into Specs  `[feature: architecture-resolve-selections-into-specs]`

- Are the selections from `mde init` resolved into decisions, and are the Targets in scope recorded?
- Does the architecture diagram show the components and dependencies the specifications decide, and agree with them?
