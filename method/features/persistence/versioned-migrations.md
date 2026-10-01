---
type: feature
id: versioned-migrations
title: Versioned migrations
origin: mde
impacts:
  - persistence
  - testing
default: n/a
---

# Versioned migrations

## Purpose

Evolve persisted structure repeatably while protecting existing data and adopted contracts.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

Use the selected database/runtime migration tooling. Keep ordered, version-controlled changes and validate them against the current physical design. Design a rollback or forward-recovery approach appropriate to the operation; not every destructive schema change has a safe automatic down migration. Keep sample loading distinct from production migration.

## Impact on testing

Verify applicable migration paths on controlled data, including existing-state upgrades and intentional constraints. Record actual execution and recovery limitations.

## Checks

- Do migrations realize the intended physical design without unintended data loss?
- Are order, repeatability and upgrade compatibility tested where applicable?
- Is recovery behavior explicit and does execution have evidence?
