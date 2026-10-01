---
type: feature
id: env-contract
title: Application configuration contract
origin: mde
impacts:
  - server
  - api
  - web-ui
default: n/a
---

# Application configuration contract

## Purpose

Make application configuration explicit, discoverable and appropriate to the selected runtime.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

Record required values, defaults, secret sources and validation in Technology/Architecture. Environment variables, config files or managed configuration are supported techniques; .env is an option, not a universal production requirement. Use the databases and services actually selected.

## Impact on api

Resolve bind addresses, ports and external URLs through configured values; report missing required configuration clearly. Do not expose secrets.

## Impact on web-ui

Expose only browser-safe configuration and resolve API/base paths consistently with deployment. Keep privileged credentials server-side.

## Checks

- Are required values and defaults documented and validated?
- Do ports, endpoints and service connections follow selected configuration?
- Are secrets kept out of source, browser payloads and logs?
