---
type: feature
id: stable-selectors
title: Stable selectors
origin: mde
impacts:
  - web-ui
default: n/a
---

# Stable selectors

## Purpose

Important elements carry stable selectors or accessible labels — enabling both E2E test
targeting and annotation targeting.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on web-ui

- Important elements carry stable selectors or accessible labels (`id` or `data-testid` first), which UI tests and annotations both rely on.

## Checks

- Do important elements carry stable selectors or accessible labels?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on testing

E2E/UI tests drive the running UI through these selectors; without them, scenarios are brittle.
