---
type: feature
id: static-vs-executable-classification
title: Verification check classification
origin: mde
impacts:
  - testing
default: n/a
---

# Verification check classification

## Purpose

Distinguish artifact inspection, executable checks, environment dependencies and semantic review without hiding missing evidence.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

Classify each applicable check and the evidence needed. Repair routine fixable setup within authorized scope. If a check cannot run, record the cause and required next action as blocked/unexecuted; static inspection is not a substitute for execution. Strategy determines whether unresolved checks block acceptance or require an explicit waiver.

## Checks

- Are checks classified honestly with their prerequisites?
- Are unsupported/unexecuted checks distinguished from passed checks?
- Is an acceptance decision traceable to evidence and explicit waivers under Strategy?
