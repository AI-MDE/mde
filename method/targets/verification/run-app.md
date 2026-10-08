---
type: verification-view
title: Verification — run-app
---

# Verification — run-app — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the run-app target: these check blocks live
     HERE and nowhere else. targets/app\run-app.md holds the
     generation behavior; targets/audit/run-app.md holds the audit concerns. -->

### Build and regression run (run-app)  `[feature: build-and-regression]`

- `build-and-regression/build-log-present` Is `build.log` present, showing `mde:build` exit 0?
- `build-and-regression/test-log-present` Is `test.log` present, showing the whole `mde:test` suite ran and exited 0, not a subset and not a stale run?
