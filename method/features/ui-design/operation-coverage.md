---
type: feature
kind: build
id: ui-design-operation-coverage
title: Operation coverage
origin: mde
impacts:
  - ui-design
  - testing
---

# Operation coverage

## Purpose

The "Operation coverage" rules of the ui-design Target that no other Feature supplies.

## Impact on ui-design

Derive the required UI operations from the users, use cases, and declared entity operations that need a UI, not from the pages that happen to exist. Each is offered by an action in the application, bound to its operation, as the authorization and the lifecycle allow. A non-UI or system operation is marked explicitly not applicable, so an intentional exclusion is distinguishable from a missing action.

## Impact on testing

- Every use case, and every operation it invokes, is proven by a test scenario tagged with the use case or the `entity.op`, and every business rule by one that accepts and one that refuses. A test proves what was built, so this is the testing Target's, not the UI design's: a design or a prototype has no tests to prove it with (Method 0.7.18).

## Verify

- `use-cases-proven` [testing · check] Is every use case, and every operation it invokes, proven by a test scenario tagged with the use case or the `entity.op` (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```
