---
type: feature
kind: build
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

- User guide screenshots are taken from the running application, preferably captured by the UI test that proves the use case, so they are refreshed whenever it runs.
- **A section per page.** Each designed page has its section in the user guide, anchored by the page's id in the page set (`<a id="cases"></a>` before its heading): what the page is for and how to use it, in the guide's words, with its screenshot, linking the use-case walkthroughs that pass through it. It does not repeat what the design says of the page (its fields, its rules, who may do what): the application shows those beside it, from the design ([online help](../../optional-features/behavior/online-help.md)). The section runs to the next heading of its level or higher.

## Verify

- `guides-written` [documentation · check] Is every guide the application needs written in the App area's `docs/`: the user guide with a user interface, the admin guide with roles, the operations guide when the architecture says how it is deployed (`mde verify`, Documentation row)?
  ```check
  Then every guide the application needs must be written
  ```

- `guide-page-sections` [documentation · check] Does the user guide have a section for every designed page, anchored by its page-set id (`mde verify`, Documentation row)?
  ```check
  Then every designed `page` must have its section in the user guide
  ```

## Audit

- When there is a user interface, does the user guide explain how to perform every implemented use case, step by step with a screenshot per step, including its result and what can go wrong? A missing use case, a step without a screenshot, or a screenshot that no longer matches the interface fails.
- Does the user guide start with what the application is for, its roles, sign-in, and navigation?
