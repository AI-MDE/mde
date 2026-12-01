---
type: feature
kind: build
id: versioned-migrations
title: Versioned migrations
origin: mde
impacts:
  - persistence
default: n/a
---

# Versioned migrations

## Purpose

Evolve persisted structure repeatably while protecting existing data and adopted contracts.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

- Migrations are ordered, versioned, and atomic (a failed one leaves the database as if it never ran), with the recovery limits of each destructive change known; sample data loads apart from them.

## Audit

- Do migrations realize the physical design without unintended data loss, applying atomically, ordered, and repeatable, with recovery explicit?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on testing

Verify applicable migration paths on controlled data, including existing-state upgrades and intentional constraints. Record actual execution and recovery limitations.
