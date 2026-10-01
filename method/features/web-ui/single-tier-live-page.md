---
type: feature
id: single-tier-live-page
title: Reusable live pages
origin: mde
impacts:
  - ui-design
  - web-ui
default: n/a
---

# Reusable live pages

## Purpose

Use the same working page implementation for prototyping and the application where appropriate.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on ui-design

Design real interactions and contracts for the requested scope. Prototype status describes maturity and release intent; it does not require a separate mock screen or fake backend.

## Impact on web-ui

Render connected sample data through the selected application components. Preserve behavior when moving between supported environments. A substitute is used only by explicit choice and its limits are visible.

## Checks

- Does the page perform the scoped interactions against the selected data source?
- Are prototype limitations and unimplemented behavior visible?
- Can the working page be reused without replacing it with a separate production screen?
