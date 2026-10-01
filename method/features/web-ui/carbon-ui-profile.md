---
type: feature
id: carbon-ui-profile
title: Carbon UI profile
origin: mde
impacts:
  - ui-design
  - web-ui
default: on
---

# Carbon UI profile

## Purpose

Provide coherent component and interaction guidance when IBM Carbon is the selected UI profile.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on ui-design

Translate semantic Page Design into supported Carbon patterns without changing business meaning. Record deliberate departures where necessary.

## Impact on web-ui

Use the adopted Carbon packages, tokens and accessible components consistently. Reuse application wrappers where appropriate; do not introduce Carbon into an application using another selected profile.

## Checks

- Is Carbon explicitly selected in the owning Architecture/Technology decision?
- Does the UI use supported components and accessible interaction patterns?
- Are deviations intentional and consistent?
