---
type: feature
id: app-start-contract
title: Application start and health contract
origin: mde
impacts:
  - server
default: n/a
---

# Application start and health contract

## Purpose

Start the required application components predictably and identify the result without disturbing unrelated processes.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

One documented invocation starts every component the scoped application needs, first bringing up what the application owns (its database, created when missing, migrated, and seeded); configuration decides ports and addresses. A busy port is handled by checking ownership, never by blindly killing an unrelated process. The health or status endpoint identifies the expected application and reports failing dependencies.

## Checks

- Does one invocation, from a fresh clone, bring up the application's own database and start all components, does health identify the application and its failing dependencies, and are busy ports handled without killing unrelated processes?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on api

Expose the adopted health/status information with useful application/component identity. The endpoint and identity mechanism follow the actual runtime integration contract rather than a universal nonce-file requirement.

### Impact on web-ui

Start or serve the UI along with dependencies required by its selected architecture. Workbench embedding must use the configured working address and verify the expected application.
