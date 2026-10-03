---
type: verification-view
title: Verification — dev-setup
---

# Verification — dev-setup — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the dev-setup target: these check blocks live
     HERE and nowhere else. targets/app\dev-setup.md holds the
     generation behavior; targets/audit/dev-setup.md holds the audit concerns. -->

### Readiness logs  `[feature: dev-setup-readiness-logs]`

- Are all the required readiness logs present, and does each show success (a live connection and round trip, a passing health check with the right name, exit 0), with none showing an error?
- Once `db-connect.log` showed a live connection, did every later environment-dependent check actually run?

### Dev environment setup (install-dev)  `[feature: install-dev]`

- Does the application ship an `install-dev` script that sets up configuration without overwriting it, installs dependencies and tools, checks the database, and runs a smoke test, reporting blockers clearly?
- Does every import resolve to a declared dependency?

- When the database could not be reached, was the exact connection reported and the user directed to fix it, rather than the step skipped or deferred?
