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

## Evidence

The rows of the Evidence Package this Target owns: what `mde verify` measures and reports for it, each by its id. Tools take a row's title and what it proves from here.

| Row | Title | Proves | Needs |
|---|---|---|---|
| configuration | Configuration | Every .env key is in .env.example, .env is not tracked, and no port or secret is written in source. | — |
| readiness-logs | Readiness logs | Each readiness log is present and shows success. | — |
| imports-declared | Imports declared | Every import is a declared dependency. | — |

## Composed behavior

### Readiness logs  `[feature: dev-setup-readiness-logs]`

Each step writes its real captured output, timestamped, under `evidence/tests/logs/`: `env-check.log` (the resolved connection target, never the password), `db-connect.log` (a real connection and a `SELECT 1` round trip), `migrate.log` (exit 0), `health.log` (the expected application name), `smoke.log` (exit 0), `teardown.log` (the ports freed). A missing log means the step did not run; a non-zero exit means it failed; either blocks. Once `db-connect.log` shows a live connection, no later check may be deferred for "no environment".

### Application configuration contract  `[feature: env-contract]`

- Required values, defaults, secret sources, and validation are recorded in the technology Specs. Environment variables, configuration files, or managed configuration are all valid; `.env` is an option, not a universal production requirement. Use the databases and services actually selected.
- Bind addresses, ports, and external URLs come from configuration; missing required configuration is reported clearly.
- **Every port is set in one place: the `.env` at the project root**, next to `mde.json`, with `.env.example` committed listing each one with its default (`.env` itself is not committed). That covers each port the application listens on or connects to (on the MDE runtime, its one port, `MDE_RUNTIME_PORT`, for its API and its pages; on a full stack, `WEB_PORT` for the pages' server and `API_PORT` for the API; the database's, in `DB_PORT` or its connection URL) and the Workbench's own (`MDE_WORKBENCH_PORT`). Source, scripts, and tool configuration (a Vite config, a proxy target, a container file, `package.json`'s `"mde": { "url" }`, which may say `http://localhost:${WEB_PORT}`) read these and never hard-code a port, and an address one tier uses to reach another is built from them (a proxy target `http://localhost:${API_PORT}`). A tier in its own folder loads the project-root `.env` (a Vite app sets `envDir` to it), not a `.env` of its own. A server whose port is busy fails with that error; it never moves to another port (a Vite app sets `strictPort`), so the address the Workbench opens is the one the server runs on. In production the same names come from whatever configuration the deployment provides.
- **Where the pages get their data is set in `.env` too, spelled out:** `SERVER_SOURCE=api` (the application's own backend) or `SERVER_SOURCE=runtime` (the MDE runtime, for a prototype only), and `API_BASE` (the backend's path prefix, such as `/api`, proxied to `API_PORT`). The frontend reads its data only through its one data-access module ([configured data sources](../../features/prototyping/data-source-switch.md)): with `api`, through `API_BASE`; with `runtime`, at `MDE_RUNTIME_URL` (the runtime's own server, `MDE_RUNTIME_PORT`). Once the application has its own backend, the module serves both, and `SERVER_SOURCE` alone chooses: no other frontend code calls the MDE runtime (`/api/<entity>` on its port, `/model`).
- **Authentication is set in `.env` too** ([authentication](../../stacks/README.md#authentication-on-node-ai-mdeauth)): `AUTH_MODE` (`none` or `local`), `AUTH_SECRET` (the session key, a secret: in `.env.example` with an empty value), `AUTH_SESSION_HOURS`, `AUTH_ADMIN_ROLE`, and, in development only, `AUTH_BYPASS` and `AUTH_DEV_PASSWORD`. None of them reaches the browser.
- Secrets never appear in source, browser payloads, or logs. The browser receives only browser-safe configuration; privileged credentials stay on the server.

### Dev environment setup (install-dev)  `[feature: install-dev]`

One idempotent script brings the development environment up from a clone: it creates `.env` from `.env.example` when absent (never overwriting it), runs `mde:install` and checks the stack's tools (every import resolving to a declared dependency), checks the database is reachable and migrations apply, then starts the application (`mde:start`), checks its health and identity, runs a smoke test, and stops what it started. A blocker (a missing tool, an unreachable database, a busy port) is reported with what was tried (host, port, database, never the password), and the script stops.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/dev-setup.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
