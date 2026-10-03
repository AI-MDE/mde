---
type: verification-view
title: Verification — run-app
---

# Verification — run-app — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the run-app target: these check blocks live
     HERE and nowhere else. targets/app\run-app.md holds the
     generation behavior; targets/audit/run-app.md holds the audit concerns. -->

### Build and regression run (run-app)  `[feature: build-and-regression]`

- Is `build.log` present, showing `mde:build` exit 0?
- Is `test.log` present, showing the whole `mde:test` suite ran and exited 0, not a subset and not a stale run?
