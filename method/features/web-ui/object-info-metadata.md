---
type: feature
id: object-info-metadata
title: Object identity and metadata presentation
origin: mde
impacts:
  - ui-design
  - web-ui
default: on
---

# Object identity and metadata presentation

## Purpose

Expose useful identity, audit or provenance context when the user needs it.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on ui-design

Determine which object metadata is relevant for the Page’s users and tasks. An Info panel, detail section or contextual disclosure is a design choice, not mandatory chrome for every object. Technical identity may support testing without becoming the visible business label.

## Impact on web-ui

Render selected metadata accurately with appropriate permissions. Keep record identity stable for navigation, actions and tests. Do not expose secrets or internal filesystem paths.

## Checks

- Can interactions and tests identify the correct business object?
- Is required metadata accurate, relevant and access-controlled?
- Are technical identifiers kept distinct from human-readable business labels?
