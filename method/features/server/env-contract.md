---
type: feature
kind: build
id: env-contract
title: Application configuration contract
origin: mde
impacts:
  - dev-setup
default: n/a
---

# Application configuration contract

## Purpose

Make application configuration explicit, discoverable and appropriate to the selected runtime.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on dev-setup

- Required values, defaults, secret sources, and validation are recorded in the technology Specs. Environment variables, configuration files, or managed configuration are all valid; `.env` is an option, not a universal production requirement. Use the databases and services actually selected.
- Bind addresses, ports, and external URLs come from configuration; missing required configuration is reported clearly.
- **Every port is set in one place: the `.env` at the project root**, next to `mde.json`, with `.env.example` committed listing each one with its default (`.env` itself is not committed). That covers each port the application listens on or connects to (on the MDE runtime, its one port, `MDE_RUNTIME_PORT`, for its API and its pages; on a full stack, `WEB_PORT` for the pages' server and `API_PORT` for the API; the database's, in `DB_PORT` or its connection URL) and the Workbench's own (`MDE_WORKBENCH_PORT`). Source, scripts, and tool configuration (a Vite config, a proxy target, a container file, `package.json`'s `"mde": { "url" }`, which may say `http://localhost:${WEB_PORT}`) read these and never hard-code a port, and an address one tier uses to reach another is built from them (a proxy target `http://localhost:${API_PORT}`). A tier in its own folder loads the project-root `.env` (a Vite app sets `envDir` to it), not a `.env` of its own. A server whose port is busy fails with that error; it never moves to another port (a Vite app sets `strictPort`), so the address the Workbench opens is the one the server runs on. In production the same names come from whatever configuration the deployment provides.
- **On the MDE runtime, what a fault in the design does at start is set in `.env`: `MODEL_ERROR`**, `leave-out` (the default, but in production): it starts without the parts the faults are in, lists each fault with what it left out in its log and its `/health` (`modelErrors`), so the rest of the application can be used while the design is fixed; `stop` (the default in production): it doesn't start, and lists every fault. `mde verify` and `mde prepare` judge the design as `stop` does, whatever the setting. A port browsers refuse (4045 …) is never the application's.
- **Where the pages get their data is set in `.env` too, spelled out:** `SERVER_SOURCE=api` (the application's own backend) or `SERVER_SOURCE=runtime` (the MDE runtime, for a prototype only), and `API_BASE` (the backend's path prefix, such as `/api`, proxied to `API_PORT`). The frontend reads its data only through its one data-access module ([configured data sources](../prototyping/data-source-switch.md)): with `api`, through `API_BASE`; with `runtime`, at `MDE_RUNTIME_URL` (the runtime's own server, `MDE_RUNTIME_PORT`). Once the application has its own backend, the module serves both, and `SERVER_SOURCE` alone chooses: no other frontend code calls the MDE runtime (`/api/<entity>` on its port, `/model`).
- **Authentication is set in `.env` too** ([authentication](../../stacks/README.md#authentication-on-node-ai-mdeauth)): `AUTH_MODE` (`none` or `local`), `AUTH_SECRET` (the session key, a secret: in `.env.example` with an empty value), `AUTH_SESSION_HOURS`, `AUTH_ADMIN_ROLE`, and, in development only, `AUTH_BYPASS` and `AUTH_DEV_PASSWORD`. None of them reaches the browser.
- Secrets never appear in source, browser payloads, or logs. The browser receives only browser-safe configuration; privileged credentials stay on the server.

## Verify

- `env-declares-source` [dev-setup · check] Does `.env` declare `SERVER_SOURCE` as `api` or `runtime` (`mde verify`, Server source row)?
  ```check
  Given the application has a user interface
  Then the pages must read from the source .env names
  ```
- `config-declared` [dev-setup · check] Is every `.env` key listed in `.env.example`, `.env` not tracked by git, and no port or secret written in source, scripts, or tool configuration (`mde verify`, Configuration row)?
  ```check
  Then every configuration key must be listed in .env.example, and .env not tracked
  ```
- `no-config-in-source` [dev-setup · lint] Is no port, password, secret, key, or token written in source, scripts, or config files, each taken from `.env` (`mde verify`, Configuration row)?
- `frontend-reads-own-api` [dev-setup · lint] With a user interface: does no frontend code but the one data-access module call the MDE runtime or the backend, so `.env` alone chooses the source (`mde verify`, Server source row)?
  ```check
  Given the application has a user interface
  ```

## Audit

- Are required configuration values documented and validated, and are secrets kept out of source, browser payloads, and logs?
- Is every port, and every address between tiers, set in the project-root `.env` and listed in `.env.example`, with no port hard-coded in source, scripts, or tool configuration?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on api

Resolve bind addresses, ports and external URLs through configured values; report missing required configuration clearly. Do not expose secrets.

### Impact on web-ui

Expose only browser-safe configuration and resolve API/base paths consistently with deployment. Keep privileged credentials server-side.
