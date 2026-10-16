---
type: feature
kind: build
id: api-checks
title: API checks across Features
origin: mde
impacts:
  - api
---

# API checks across Features

## Purpose

Checks of the API Target that span several of its Features, so they belong to none of them alone.

## Verify

- `endpoints-live` [api · test] Is every endpoint live (persists, with a data-store path in the log) and every business rule enforced (violation rejected and not persisted)?
- `api-requirements-built` [api · check] Is every requirement the API realizes (each use case and business rule of the Specs in scope) built (`mde verify`, API built row)?
  ```check
  Then every requirement the API realizes must be built
  ```
