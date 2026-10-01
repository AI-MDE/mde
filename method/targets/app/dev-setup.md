---
type: target
id: TARGET-DEV-SETUP
title: dev-setup
applies_when:
  - a work prepares or verifies the development environment (operation setup)
  - a work needs the runtime proven (database reachable, app starts) before building on it
inputs:
  - tech-stack
  - derived: from tech-stack — runtimes, services, and tools its axes require; ask for values and for permission to install or create them
---

# dev-setup

## Purpose

Before any features are built on it, the development environment must be proven
real and runnable — not assumed. This target owns the readiness proof: the
environment is brought up (`install-dev`), the database is reached, the app
starts and identifies, and a minimal smoke test passes — each step captured as
a real log. Its whole reason to exist is that "the environment works" becomes a
**required, evidenced output** a work must produce, so it can never be quietly
deferred as "requires environment."

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (`—` = one per app). The verifier reads this to check the work's manifest produced each mandated output. Each log is the real captured output of that smokescreen step, written live — a missing log means the step did not run; a log present but showing a non-zero exit / connection error is a blocker, not a satisfied output.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| env-check-log | _(target-native)_ | work/current/work/current/verification/logs/env-check.log | — | always |
| db-connect-log | _(target-native)_ | work/current/work/current/verification/logs/db-connect.log | — | db-in-scope |
| migrate-log | migration-evidence | work/current/work/current/verification/logs/migrate.log | — | migrations-exist |
| health-log | _(target-native)_ | work/current/work/current/verification/logs/health.log | — | always |
| smoke-log | _(target-native)_ | work/current/work/current/verification/logs/smoke.log | — | always |
| teardown-log | _(target-native)_ | work/current/work/current/verification/logs/teardown.log | — | always |

**`db-connect.log` is the proof the database is reachable** — a real connection to the live
`DATABASE_URL` plus a trivial round-trip (`SELECT 1` or equivalent). When the app has a
database (`db-in-scope`), a dev-setup work's manifest **must** contain it and the verifier's
mandated-output gate fails when it is missing: a work cannot claim it prepared the environment
while having no evidence the database was ever reached. Once `db-connect.log` shows a live
connection, the runtime is **proven capable**, so any later `requires-environment` check in the
same work may **not** be deferred for "no environment" — that is a defect (see the evaluate
deferral audit). The connection detail logged is host/port/db only, **never the password**.

This is distinct from `db-report.json` (mandated by `TARGET-PERSISTENCE`): `db-connect.log`
proves the database is **reachable** (an environment fact any dev-setup work owes when a DB is
in scope); `db-report.json` proves the **schema the migrations declared exists** (a
schema-building fact only a work that actually creates schema owes). A pure environment-prep
work that defers schema owes the former, not the latter.

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [install-dev](../../features/server/install-dev.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

