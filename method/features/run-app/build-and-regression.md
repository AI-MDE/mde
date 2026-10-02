---
type: feature
id: build-and-regression
title: Build and regression run (run-app)
origin: mde
impacts:
  - run-app
default: n/a
---

# Build and regression run (run-app)

## Purpose

When a work generates runnable code, the app must actually **build** and its **full**
test suite must still **pass** — proving the change compiles and did not break the rest
of the app.

## Applicability

Applies when the work affects a runnable application. Strategy controls acceptance and verification; this Feature describes the required observable result.

## Impact on run-app

Work that produces runnable code **runs the app it generated** — after `dev-setup`
has proven the environment (env resolved, database reached, app starts). Two
executions, each leaving a required log under `work/current/verification/logs/`:

| log | proves | pass condition |
|---|---|---|
| `build.log` | the generated code builds | `mde:build` ran to completion, exit 0 |
| `test.log` | the **FULL** suite still passes (regression) | the whole `mde:test` suite ran and exited 0 — not just the work's new tests |

The regression point is what makes run-app more than "build": running the *whole*
suite proves the change did not break previously-working behaviour anywhere.

Log capture (real captured output, UTF-8, missing = didn't run, non-zero = failed) is
governed by [captured-command-output](../testing/captured-command-output.md) — the same rule as every other execution log.
run-app **runs** the `mde:build`/`mde:test` scripts that `server`/`testing`
authored; running is not authoring.

## Checks

- Did the generated code build — is `build.log` present and showing `mde:build` exit 0?
  · evidence: `work/current/verification/logs/build.log`
  · when: requires-environment

- Did the FULL test suite pass (regression) — is `test.log` present, showing the whole
  `mde:test` suite ran and exited 0 (not a subset, not a stale run)?
  · evidence: `work/current/verification/logs/test.log` + the run report
  · when: requires-environment
