---
type: feature
kind: build
id: ui-design-the-page-set
title: The page set
origin: mde
impacts:
  - ui-design
---

# The page set

## Purpose

The "The page set" rules of the ui-design Target that no other Feature supplies.

## Impact on ui-design

Understand the purpose, actors, inputs, actions, and navigation before choosing pages. The page set follows from the actual users, business outcomes, entities, and use cases by the UI conventions: entity list and detail, parent and children, task, matching, and dashboard pages, as the use cases need them. Reuse existing pages and avoid unnecessary pages and duplicate interactions. The set is what the application routes; it is not recorded in a separate design document.

## Verify

- `page-set-recorded` [ui-design · check] With a user interface: is the page set recorded in `specs/design/page-set.md`, the pages the built ones are measured against (`mde verify`, Page set row)?
  ```check
  Given the application has a user interface
  Then the page set must be recorded in specs/design/page-set.md
  ```
