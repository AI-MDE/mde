---
type: target
id: dev-setup
title: Development setup
---

# Development setup

What a good development environment setup looks like, and how to prove it: before anything is built on it, the environment is shown to be real and runnable, never assumed. "The environment works" is an evidenced output, so it can never be quietly deferred as "requires an environment".

## Applies when

- the work sets up or changes the development environment, its dependencies, or its required services;
- the work is the first to run the application on a machine.

## Governs

The `install-dev` script and its readiness logs.

## Outputs

| Output | Where | When |
|---|---|---|
| `install-dev` script | committed, or the `mde:install-dev` script role | always |
| `env-check.log` | `evidence/tests/logs/` | always |
| `db-connect.log` | `evidence/tests/logs/` | when the application has a database |
| `migrate.log` | `evidence/tests/logs/` | when the application has migrations |
| `health.log`, `smoke.log`, `teardown.log` | `evidence/tests/logs/` | always |

## Features

Compiled from the Features that impact this Target (`impacts: [dev-setup]`). Apply each one's *Impact on dev-setup* section and its Checks to the outputs in scope.

- [Dev environment setup (install-dev)](../../features/server/install-dev.md): A generated app can bring its **development environment** up from nothing by a single documented script — so a new machine (or a verification run) goes from clone to a working, testable app without undocumented manual steps.

## Rules

### Readiness logs

Each step writes the real captured output of what it ran, timestamped, while it runs; never a summary typed afterwards. A missing log means the step did not run; a log showing a non-zero exit or an error means it failed. Either is a blocker, never a pass.

| Log | Proves | Passes when it shows |
|---|---|---|
| `env-check.log` | configuration resolved | the resolved connection target (host, port, database; never the password) |
| `db-connect.log` | the database is reachable | a real connection and a trivial round trip (`SELECT 1` or equivalent) |
| `migrate.log` | migrations apply | the migrate operation ran to completion, exit 0 |
| `health.log` | the application started and identifies itself | the health check passed, with the expected application name |
| `smoke.log` | the smoke test passed | exit 0 |
| `teardown.log` | what was started was stopped | the application's ports were freed |

`db-connect.log` proves the database is reachable; it is distinct from the schema report the [persistence](persistence.md) Target requires. Once it shows a live connection the environment is proven capable, and any later check in the same work that needs the environment must run; deferring it for "no environment" is a defect.

## Checks

- Are all the required readiness logs present, and does each show success (a live connection and round trip, a passing health check with the right name, exit 0), with none showing an error?
- When the database could not be reached, was the exact connection reported and the user directed to fix it, rather than the step skipped or deferred?
- Once `db-connect.log` showed a live connection, did every later environment-dependent check actually run?
- Do the outputs pass the Checks of each Feature above that applies to them?
