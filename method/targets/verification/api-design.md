---
type: verification-view
title: Verification — api-design
---

# Verification — api-design — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the api-design target: these check blocks live
     HERE and nowhere else. targets/design\api-design.md holds the
     generation behavior; targets/audit/api-design.md holds the audit concerns. -->

### api-design rules  `[feature: api-design-rules]`

- Does every operation a use case invokes exist on its entity, with its access declared?
- Are inputs, outputs, validation, error mapping, and authorization enforcement designed for each operation in scope?
- Does each API Contract trace to the entity operations and use cases behind it, and agree with them?
