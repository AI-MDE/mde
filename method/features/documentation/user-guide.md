---
type: feature
id: user-guide
title: User guide (whole-system, end-user)
origin: mde
impacts:
  - documentation
default: n/a
---

# User guide (whole-system, end-user)

## Purpose

A UI-bearing app ships one consolidated, whole-system manual an end user reads to operate the
application — distinct from the per-use-case walkthroughs, which each trace a single actor path.

## Applicability

Applies to documentation and evidence relevant to the requested scope. Durable application meaning belongs in Specs; execution findings and evidence belong in Work or configured reports.

## Impact on documentation

When the UI is in scope, the app ships **one user guide** at `app/docs/user-guide.md`, the manual an end user reads to operate the application, written for a non-technical user. It starts with what the application is for, its roles, how to sign in, and how to navigate, then explains **how to perform every implemented use case**, step by step, with a screenshot per step, the result, and what can go wrong.

Screenshots (in `app/docs/screenshots/`) are taken from the running application, preferably captured by the UI test that proves the use case, so they are refreshed whenever it runs. The guide describes the application as built, matching its actual pages, not the intended design. A guide that omits an implemented use case, a step without a screenshot, or a screenshot that no longer matches the interface is incomplete; flag it.

## Checks

- When the UI is in scope, does `app/docs/user-guide.md` start with the application's purpose, roles, sign-in, and navigation, and explain how to perform every implemented use case, step by step with a screenshot per step, including its result and what can go wrong? A missing use case, a step without a screenshot, or a screenshot that no longer matches the interface fails.
  · evidence: `app/docs/user-guide.md` and its screenshots
  · when: static
