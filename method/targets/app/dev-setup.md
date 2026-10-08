---
type: target
id: dev-setup
title: Development setup
applies_when:
  - the work sets up or changes the development environment, its dependencies, or its required services
  - the work is the first to run the application on a machine
stage: skeleton
---

# Development setup

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good development environment setup looks like, and how to prove it: before anything is built on it, the environment is shown to be real and runnable, never assumed. "The environment works" is an evidenced output, so it can never be quietly deferred as "requires an environment".

It governs: The `install-dev` script and its readiness logs.

## Outputs

| Output | Where | When |
|---|---|---|
| `install-dev` script | committed, or the `mde:install-dev` script role | always |
| `env-check.log` | `evidence/tests/logs/` | always |
| `db-connect.log` | `evidence/tests/logs/` | when the application has a database |
| `migrate.log` | `evidence/tests/logs/` | when the application has migrations |
| `health.log`, `smoke.log`, `teardown.log` | `evidence/tests/logs/` | always |

## Composed behavior

### Readiness logs  `[feature: dev-setup-readiness-logs]`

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

### Dev environment setup (install-dev)  `[feature: install-dev]`

One documented script brings the development environment up from nothing, so a new machine or a verification run goes from clone to a working, testable application without undocumented steps:

- **Configuration**: create `.env` from the committed `.env.example` if absent, never overwriting an existing one, and fill machine-specific values.
- **Dependencies**: run `mde:install`, and make sure the stack's required tools are present, or report exactly what is missing and how to get it. Every import in the source resolves to a dependency declared in the project manifest (`package.json`, `pyproject.toml`, …); an undeclared package is a failure, never deferred.
- **Database**: check the database from the configuration is installed and reachable, and that migrations apply to it.
- **Smoke test**: start the application (`mde:start`), call its health check and confirm its identity, run a small smoke test, and stop what it started.

The script is idempotent and reports blockers clearly (a missing tool, an unreachable database, a busy port) rather than failing opaquely or carrying on with a broken environment. On a connection or authentication failure it reports the exact connection it tried (host, port, database, never the password), directs the user to fix the configuration, and stops; it never skips or defers.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/dev-setup.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
