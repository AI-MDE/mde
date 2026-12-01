---
type: feature
kind: build
id: dev-setup-readiness-logs
title: Readiness logs
origin: mde
impacts:
  - dev-setup
---

# Readiness logs

## Purpose

The "Readiness logs" rules of the dev-setup Target that no other Feature supplies.

## Impact on dev-setup

Each step writes its real captured output, timestamped, under `evidence/tests/logs/`: `env-check.log` (the resolved connection target, never the password), `db-connect.log` (a real connection and a `SELECT 1` round trip), `migrate.log` (exit 0), `health.log` (the expected application name), `smoke.log` (exit 0), `teardown.log` (the ports freed). A missing log means the step did not run; a non-zero exit means it failed; either blocks. Once `db-connect.log` shows a live connection, no later check may be deferred for "no environment".

## Verify

- `readiness-logs-present` [dev-setup · check] Are all the required readiness logs present, and does each show success (a live connection and round trip, a passing health check with the right name, exit 0), with none showing an error (`mde verify`, Readiness logs row)?
  ```check
  Then every readiness log must be present and show success
  ```
- `checks-ran-after-connect` [dev-setup · ask] Once `db-connect.log` showed a live connection, did every later environment-dependent check actually run?
