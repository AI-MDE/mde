---
type: feature
id: env-contract
title: Application configuration contract
origin: mde
impacts:
  - server
default: n/a
---

# Application configuration contract

## Purpose

Make application configuration explicit, discoverable and appropriate to the selected runtime.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

- Required values, defaults, secret sources, and validation are recorded in the technology Specs. Environment variables, configuration files, or managed configuration are all valid; `.env` is an option, not a universal production requirement. Use the databases and services actually selected.
- Bind addresses, ports, and external URLs come from configuration; missing required configuration is reported clearly.
- Secrets never appear in source, browser payloads, or logs. The browser receives only browser-safe configuration; privileged credentials stay on the server.

## Checks

- Are required configuration values documented and validated, and are secrets kept out of source, browser payloads, and logs?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on api

Resolve bind addresses, ports and external URLs through configured values; report missing required configuration clearly. Do not expose secrets.

### Impact on web-ui

Expose only browser-safe configuration and resolve API/base paths consistently with deployment. Keep privileged credentials server-side.
