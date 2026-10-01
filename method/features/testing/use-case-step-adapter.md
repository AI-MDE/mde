---
type: feature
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

Choose or implement adapters for the selected runner and application boundaries. Steps must drive real operations/UI with scenario-visible data and assert effects. Reuse adapters where useful; a universal grammar, generated feature tree or shared MDE compiler is not assumed. Capture evidence from actual execution, including failures.

## Checks

- Do selected suites have functioning step definitions or equivalent adapters?
- Does the test entry point actually execute every required suite?
- Do adapters exercise the intended interfaces with real data and assertions?
- Are missing adapters reported as unexecuted tests, not successful scenario files?
