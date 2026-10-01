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

Verification predicate (specification for a future collector; not executable):

```text
# UI design compliance — DETERMINISTIC core, cross-cutting over all page artifacts
# (scope=work scanning $scope.trace): every page must carry stable selectors
# (data-testid) so it is test- and annotation-addressable.
EVERY $t IN $scope.trace WHERE $t.type IS "source"  AND  $t.path MATCHES "src/web/src/pages/.*\.tsx$"
THEN  $t.content CONTAINS "data-testid"
  ELSE "page has no stable selectors (data-testid) — not test/annotation-addressable"
```
