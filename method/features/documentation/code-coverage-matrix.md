---
type: feature
id: code-coverage-matrix
title: Implementation coverage matrix
origin: mde
impacts:
  - documentation
default: n/a
---

# Implementation coverage matrix

## Purpose

Show which required operations are realized at applicable application surfaces, separately from execution/test coverage.

## Applicability

Applies to documentation and evidence relevant to the requested scope. Durable application meaning belongs in Specs; execution findings and evidence belong in Work or configured reports.

## Impact on documentation

Derive rows from required operations in Specs and columns from the selected Architecture. Mark each applicable cell implemented, missing, excluded or not applicable with references. Not every operation requires UI, API, Service, Repository and DB cells. Selected tracing mechanisms support discovery; markers alone do not prove execution.

## Checks

- Are rows derived from Specs rather than only implemented code?
- Are required surfaces based on the actual Architecture?
- Are missing and not-applicable cells distinguished, with evidence references?
