---
type: feature
kind: build
id: use-case-step-adapter
title: Behavior test adapters
origin: mde
impacts:
  - testing
default: n/a
---

# Behavior test adapters

## Purpose

Make selected behavioral scenarios executable through the relevant application interfaces.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- Step adapters drive the real operations or pages and assert their effects; a scenario whose steps are missing is unexecuted, never passing.

## Audit

- Does every step drive real operations or UI and assert effects, with missing adapters reported as unexecuted?
