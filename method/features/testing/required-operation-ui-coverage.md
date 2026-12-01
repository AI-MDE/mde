---
type: feature
kind: build
id: required-operation-ui-coverage
title: Required-operation UI coverage (§7)
origin: mde
impacts:
  - testing
default: n/a
---

# Required-operation UI coverage (§7)

## Purpose

Design coverage proves a required operation is **rendered**; this proves it **works** — every
role-permitted operation a page part renders has a UI/E2E scenario that performs it.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- Coverage through pages is measured against the operations each role may perform, not what the pages happen to show; a scenario asserts the outcome (the record retrievable after a reload, the update persisted), never only that a control is visible ([end-to-end tests](end-to-end-tests.md)).

## Verify

- `rendered-operations-performed` [testing · test] Does every role-permitted operation a page renders have a UI scenario that performs it in a real browser and asserts an observable outcome, with a screenshot from the run?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on ui-design

The denominator is the rendered, role-permitted operations from [operation coverage](../ui-shared/operation-coverage.md).
