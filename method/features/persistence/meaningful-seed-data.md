---
type: feature
id: meaningful-seed-data
title: Meaningful sample and seed data
origin: mde
impacts:
  - persistence
  - application-design
default: n/a
---

# Meaningful sample and seed data

## Purpose

Provide coherent fictional records that make design, prototyping and verification useful.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.


## Impact on persistence

Use the selected sample/seed location and repeatable loading mechanism. Preserve relationships, governed values and relevant business constraints; use readable fictional names and enough connected records to demonstrate the scope. Keep invalid rejection inputs separate from valid demo data. Seed loading must not replace unrelated operational records.

## Impact on application-design

Create sample records during Design even before a database or UI exists. Keep the sample representation aligned with the model and reuse it across previews and tests where appropriate. Authoring or generation are both valid techniques; no fake-API projection pipeline is mandatory.

## Checks

- Do records demonstrate normal and boundary behavior with valid relationships?
- Are labels meaningful rather than placeholder technical IDs?
- Are invalid test inputs and operational data kept separate?
- Is loading/reset repeatable and aligned with current Specs?
