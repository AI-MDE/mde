---
type: feature
kind: build
id: install-dev
title: Dev environment setup (install-dev)
origin: mde
impacts:
  - dev-setup
default: n/a
---

# Dev environment setup (install-dev)

## Purpose

A generated app can bring its **development environment** up from nothing by a
single documented script — so a new machine (or a verification run) goes from
clone to a working, testable app without undocumented manual steps. This is what
makes the runtime checks (DB reachable, app starts, tests pass) actually runnable
rather than perpetually deferred.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on dev-setup

One idempotent script brings the development environment up from a clone: it creates `.env` from `.env.example` when absent (never overwriting it), runs `mde:install` and checks the stack's tools (every import resolving to a declared dependency), checks the database is reachable and migrations apply, then starts the application (`mde:start`), checks its health and identity, runs a smoke test, and stops what it started. A blocker (a missing tool, an unreachable database, a busy port) is reported with what was tried (host, port, database, never the password), and the script stops.

## Verify

- `imports-declared` [dev-setup · lint] Does every import resolve to a declared dependency (`mde verify`, Imports declared row)?

## Audit

- Does the application ship an `install-dev` script that sets up configuration without overwriting it, installs dependencies and tools, checks the database, and runs a smoke test, reporting blockers clearly?
- When the database could not be reached, was the exact connection reported and the user directed to fix it, rather than the step skipped or deferred?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on server

The application ships the `install-dev` script: committed, or declared as the `mde:install-dev` script role. What it does, step by step, is under *Impact on dev-setup*; the readiness logs each step writes are defined by the development setup Target.
