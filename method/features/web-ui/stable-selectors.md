---
type: feature
id: stable-selectors
title: Stable selectors
origin: mde
impacts:
  - web-ui
  - testing
default: n/a
---

# Stable selectors

## Purpose

Important elements carry stable selectors or accessible labels — enabling both E2E test
targeting and annotation targeting.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on web-ui

Stable selectors or accessible labels exist for important elements (`id` / `data-testid` first,
DOM path as fallback). This is the expectation the annotations capability and E2E tests both rely
on to address elements.

## Impact on testing

E2E/UI tests drive the running UI through these selectors; without them, scenarios are brittle.

## Checks

- Do important elements carry stable selectors / accessible labels (`id`/`data-testid`)?
  · evidence: page source selectors
  · when: static
