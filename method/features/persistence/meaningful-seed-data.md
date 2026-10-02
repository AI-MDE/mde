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

Create sample records during Design even before a database or UI exists. Sample data is a concrete design output, not a plan: a small, coherent set of fictional records that makes the application understandable and usable in a preview or prototype. It is instance data, not new entity definitions or business policy.

- Meaningful business labels and realistic values, not placeholder ids as display names.
- Valid relationships and enough connected records to demonstrate the scoped entities, related collections, and use cases.
- Representative lifecycle states and normal and boundary cases the model supports, without inventing states or permissions to fill a screen.
- Inputs for rejection and error scenarios kept apart, so the normal dataset stays consistent with the model.
- A documented way to view it and, with a prototype, to load or reset it repeatably in the development environment, without replacing unrelated records.

Use the project's sample or seed location and its existing loader; when none exists, a small readable data file is enough; a database or UI is not a prerequisite. Identify fictional data as such and keep it apart from operational data. Keep the samples in step with entity, relationship, rule, and design changes, and reuse them in prototypes and verification rather than keeping divergent copies. Assumptions the examples expose stay in Work; the examples do not settle them. Authoring or generation are both valid techniques; no fake-API projection pipeline is mandatory.

## Checks

- Do records demonstrate normal and boundary behavior with valid relationships?
- Are labels meaningful rather than placeholder technical IDs?
- Are invalid test inputs and operational data kept separate?
- Is loading/reset repeatable and aligned with current Specs?
