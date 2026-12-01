---
type: feature
kind: build
id: static-vs-executable-classification
title: Verification check classification
origin: mde
impacts:
  - testing
default: n/a
---

# Verification check classification

## Purpose

Distinguish artifact inspection, executable checks, environment dependencies and judgment by a second agent (audit) without hiding missing evidence.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- A check that cannot run is recorded as blocked or unexecuted, with its cause; reading the code never stands in for running it.

## Verify

- `unexecuted-visible` [testing · ask] Are unexecuted and blocked checks visible, never shown as passed?
