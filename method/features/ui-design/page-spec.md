---
type: feature
id: page-spec
title: Page specification
origin: mde
impacts:
  - ui-design
  - web-ui
default: n/a
---

# Page specification

## Purpose

Capture the interaction contract of each independently meaningful Page using the current Page meta-model.

## Applicability

Applies to applicable Page and interaction Design. The current Page meta-model remains authoritative; optional composition techniques extend its Design rather than replace its schema.

## Impact on ui-design

Record Purpose, Users, Presents, Inputs, Actions, States, Navigation, Related Use Cases and Semantic Bindings. Actions bind to actual operations and explicit record/draft/selection context. Record composition detail where needed without requiring an alternate universal Page schema.

## Impact on web-ui

Implement the owning Page contract with real scoped behavior, usable labels, validation, loading/empty/error/success states and appropriate access behavior. Preserve concept and operation references; do not substitute generic placeholder screens.

## Checks

- Does the Page capture the current meta-model structure at the depth needed for its scope?
- Do actions resolve to valid operations and the correct object context?
- Does rendered behavior agree with the owning Page and related use cases?
- Are failure, empty and access-denied states addressed when applicable?
