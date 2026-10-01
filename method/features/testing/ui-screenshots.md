---
type: feature
id: ui-screenshots
title: UI execution screenshots
origin: mde
impacts:
  - testing
  - web-ui
default: n/a
---

# UI execution screenshots

## Purpose

Provide visual evidence of required UI scenario outcomes and failures.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

Capture screenshots for relevant UI scenarios according to Strategy, including failure points and required final states. Store in the configured evidence/report location with scenario and run identity. Missing captures are reported; do not substitute a stale or generated image.

## Impact on web-ui

Make the relevant rendered state available to the selected browser test tooling. Protect sensitive data in evidence and use fictional test data where appropriate.

## Checks

- Are required captures taken from the actual scenario execution?
- Can each image be traced to its scenario/run and inspected state?
- Are failed or uncaptured scenarios visible in the report?
