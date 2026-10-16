---
type: verification-view
title: Verification — prototype
---

# Verification — prototype — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the prototype target: these check blocks live
     HERE and nowhere else. targets/app\prototype.md holds the
     generation behavior; targets/audit/prototype.md holds the audit concerns. -->

### Prototype in four visuals  `[feature: prototype]`

- `prototype/authorization-current` [prototype · check] For role-based behavior: is `specs/design/authorization.json` current with the use cases (`mde authorization --check`)?
  ```check
  Then the `authorization` must be the one the use cases derive
  ```
