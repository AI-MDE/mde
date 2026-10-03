---
type: feature
id: ui-design-operation-coverage
title: Operation coverage
origin: mde
impacts:
  - ui-design
---

# Operation coverage

## Purpose

The "Operation coverage" rules of the ui-design Target that no other Feature supplies.

## Impact on ui-design

Derive the required UI operations from the users, use cases, and declared entity operations that need a UI, not from the pages that happen to exist. Map each to a page action and its semantic binding, against the declared access and lifecycle policy. A non-UI or system operation is marked explicitly not applicable, so an intentional exclusion is distinguishable from a missing action.
