---
type: feature
id: test-correlation-id
title: Test request correlation
origin: mde
impacts:
  - testing
  - api
default: n/a
---

# Test request correlation

## Purpose

Connect test activity to the application interactions it actually exercised when cross-boundary evidence is needed.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

Choose a correlation mechanism suitable for the API, browser, transport and privacy requirements. Associate scenario/run identity with request/response evidence and relevant application logs; a particular header format is a design choice.

## Impact on api

Support the adopted correlation contract without allowing test metadata to bypass validation, authorization or production controls.

## Checks

- Can selected test requests be correlated with actual application execution?
- Are correlation values sanitized and safe for logs?
- Do assertions verify effects in addition to the correlation marker?
