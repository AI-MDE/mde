---
type: feature
id: app-runtime-scripts
title: Runtime automation integration
origin: mde
impacts:
  - server
default: n/a
---

# Runtime automation integration

## Purpose

Provide automation adapters compatible with the application tooling and selected MDE/Workbench integration.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

The application declares its operations as scripts named by role, in the `package.json` at the project root (or at the App area root). Callers, including `mde verify`, invoke them by role and never hard-code the tools behind them.

| Script | Does | Success |
|---|---|---|
| `mde:install` | install every dependency the app needs | exit 0 |
| `mde:build` | typecheck and build every tier | exit 0 |
| `mde:test` | run the full test suite (it starts nothing; the app is already running if tests need it) | exit 0 |
| `mde:start` | start every tier on its configured ports | the app answers its health check |
| `mde:health` | check the running app identifies itself and its dependencies | reports healthy |

`mde verify` runs `mde:build` and `mde:test` and records their logs in `work/current/verification/`. A stack without npm declares equivalent commands with the same roles. Declare only roles that really work; a script that does nothing and exits 0 is a defect.

## Checks

- Do configured integration commands invoke the actual operations?
- Do launch, health and stop actions agree with the integration’s implemented contract?
- Are unsupported operations visible rather than represented by success no-ops?
