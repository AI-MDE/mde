---
type: verification-view
title: Verification — dev-setup
---

# Verification — dev-setup — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the dev-setup target: these check blocks live
     HERE and nowhere else. targets/app\dev-setup.md holds the
     generation behavior; targets/audit/dev-setup.md holds the audit concerns. -->

### Readiness logs  `[feature: dev-setup-readiness-logs]`

- `dev-setup-readiness-logs/readiness-logs-present` [dev-setup · check] Are all the required readiness logs present, and does each show success (a live connection and round trip, a passing health check with the right name, exit 0), with none showing an error (`mde verify`, Readiness logs row)?
  ```check
  Then every readiness log must be present and show success
  ```
- `dev-setup-readiness-logs/checks-ran-after-connect` [dev-setup · ask] Once `db-connect.log` showed a live connection, did every later environment-dependent check actually run?

### Application configuration contract  `[feature: env-contract]`

- `env-contract/env-declares-source` [dev-setup · check] Does `.env` declare `SERVER_SOURCE` as `api` or `runtime` (`mde verify`, Server source row)?
  ```check
  Given the application has a user interface
  Then the pages must read from the source .env names
  ```
- `env-contract/config-declared` [dev-setup · check] Is every `.env` key listed in `.env.example`, `.env` not tracked by git, and no port or secret written in source, scripts, or tool configuration (`mde verify`, Configuration row)?
  ```check
  Then every configuration key must be listed in .env.example, and .env not tracked
  ```
- `env-contract/no-config-in-source` [dev-setup · lint] Is no port, password, secret, key, or token written in source, scripts, or config files, each taken from `.env` (`mde verify`, Configuration row)?
- `env-contract/frontend-reads-own-api` [dev-setup · lint] With a user interface: does no frontend code but the one data-access module call the MDE runtime or the backend, so `.env` alone chooses the source (`mde verify`, Server source row)?
  ```check
  Given the application has a user interface
  ```

### Dev environment setup (install-dev)  `[feature: install-dev]`

- `install-dev/imports-declared` [dev-setup · lint] Does every import resolve to a declared dependency (`mde verify`, Imports declared row)?
