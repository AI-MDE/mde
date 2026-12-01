---
type: feature
kind: build
id: ui-screenshots
title: UI execution screenshots
origin: mde
impacts:
  - testing
default: n/a
---

# UI execution screenshots

## Purpose

Provide visual evidence of required UI scenario outcomes and failures.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- Every UI scenario leaves screenshots from the actual run, pass or fail, as [end-to-end tests](end-to-end-tests.md) says; a missing capture is reported, never replaced by a stale or generated image.

## Verify

- `screenshots-captured` [testing · ask] Does every UI scenario have a screenshot from the actual run, pass or fail, with missing captures reported?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on web-ui

Make the relevant rendered state available to the selected browser test tooling. Protect sensitive data in evidence and use fictional test data where appropriate.
