---
type: feature
kind: build
id: gherkin-traceability
title: Behavior scenario traceability
origin: mde
impacts:
  - testing
default: n/a
---

# Behavior scenario traceability

## Purpose

Express required behavioral verification as readable scenarios with a trace to the obligation being proven.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- Use-case, business-rule and acceptance scenarios are Gherkin `.feature` files run by the stack's own Gherkin runner (cucumber-js on Node, Reqnroll on .NET), so the scenario's text is what runs, tagged as [readable test data](readable-test-data.md) says; every entity operation with an endpoint has one.

## Verify

- `scenarios-traced` [testing · ask] Are behavioral scenarios readable and traced: each tagged with the spec it proves, and every entity operation with an endpoint also covered by a scenario?
