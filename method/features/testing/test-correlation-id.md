---
type: feature
kind: build
id: test-correlation-id
title: Test request correlation
origin: mde
impacts:
  - testing
default: n/a
---

# Test request correlation

## Purpose

Connect test activity to the application interactions it actually exercised when cross-boundary evidence is needed.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- Where a test needs to show the server-side path it caused, its requests carry a run or scenario id the application logs; the effect is still asserted.

## Audit

- Can selected test requests be correlated with actual application execution?
- Are correlation values sanitized and safe for logs?
- Do assertions verify effects in addition to the correlation marker?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on api

Support the adopted correlation contract without allowing test metadata to bypass validation, authorization or production controls.
