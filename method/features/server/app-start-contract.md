---
type: feature
id: app-start-contract
title: Application start and health contract
origin: mde
impacts:
  - server
  - api
  - web-ui
default: n/a
---

# Application start and health contract

## Purpose

Start the required application components predictably and identify the result without disturbing unrelated processes.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

Record supported start/stop/health operations and endpoint contracts in the selected runtime/Technology design. Start all components needed for the scoped application. Configuration determines ports and addresses; ownership checks govern reuse and conflicts.

## Impact on api

Expose the adopted health/status information with useful application/component identity. The endpoint and identity mechanism follow the actual runtime integration contract rather than a universal nonce-file requirement.

## Impact on web-ui

Start or serve the UI along with dependencies required by its selected architecture. Workbench embedding must use the configured working address and verify the expected application.

## Checks

- Does one documented invocation start all required components?
- Does health/status identify the expected application and relevant dependency failures?
- Are busy ports handled without blindly killing unrelated processes?
- Does any selected ownership protocol have actual compatible support at both ends?
