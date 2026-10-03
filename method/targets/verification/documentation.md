---
type: verification-view
title: Verification — documentation
---

# Verification — documentation — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the documentation target: these check blocks live
     HERE and nowhere else. targets/app\documentation.md holds the
     generation behavior; targets/audit/documentation.md holds the audit concerns. -->

### Operator guide (install / deploy / run)  `[feature: operator-guide]`

- When a deployment is in scope, does the operations guide cover configuration, install, deployment for the selected target, start, stop, health, and troubleshooting, using the real configuration and scripts? Missing install or deployment steps fail.

### Release notes  `[feature: release-notes]`

- Do the release notes describe the actual release scope, matching the Git range, with every known limitation disclosed and accepted?

### Stale-doc detection  `[feature: stale-doc-detection]`

- Did each change update the documentation it affected, and does each guide match the application as built?

### User guide (whole-system, end-user)  `[feature: user-guide]`

- When there is a user interface, does the user guide explain how to perform every implemented use case, step by step with a screenshot per step, including its result and what can go wrong? A missing use case, a step without a screenshot, or a screenshot that no longer matches the interface fails.
- Does the user guide start with what the application is for, its roles, sign-in, and navigation?
