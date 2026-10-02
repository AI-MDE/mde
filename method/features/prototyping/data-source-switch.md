---
type: feature
id: data-source-switch
title: Configured data sources
origin: mde
impacts:
  - application-design
  - web-ui
default: n/a
---

# Configured data sources

## Purpose

Allow an explicitly selected environment or data source to be changed without rewriting page behavior.

## Applicability

Applies to a preview or prototype requested for the scope. Use the selected real components and connected sample data; any substitute requires an explicit project decision.

## Impact on application-design

Record the source/API contract and explicit environment configuration. A real backend is the normal prototype source; do not infer backend availability from a source filename or silently substitute a fake API.

## Impact on web-ui

Pages use the resolved data-access boundary and configured endpoints. Preserve operation and error contracts across supported environments. Substitutes, when explicitly authorized, must be visible and cannot establish production verification.

## Checks

- Does the configured source match the project decision and required API contract?
- Does changing a supported environment require configuration rather than page rewrites?
- Are any substitutes explicit, with their verification limitations recorded?
