---
type: feature
kind: build
id: audit-history
title: Audit history
origin: mde
impacts:
  - persistence-design
  - persistence
default: n/a
---

# Audit history

## Purpose

How the [Audit Trail](../../optional-features/data/audit-trail.md) optional Feature is realized
in storage: when the business needs to know **who changed what, when** (and optionally the
before/after), an entity that applies it carries audit fields and, when asked, a history trail:
deliberately, per its options, not as an accidental side effect.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

For each entity that applies the optional Feature [Audit Trail](../../optional-features/data/audit-trail.md), the schema has the audit fields its options ask for (`created_at` and `updated_at` by default; `created_by` and `updated_by` when `createdBy` and `updatedBy` are on) and, when its `history` is `state` or `full`, the history table or change log. The write path sets them: inserts set the `created_*` fields and updates the `updated_*` fields, in the repository, marked `// MDE: audit-history`. History is written on the same path as the mutation (trigger, repository hook, or service step) so a normal write cannot bypass it. Audit and history rows are not editable through the application. A `created_at` column that no write fills is dead, not auditing.

## Impact on persistence-design

- **Audit history** is opt-in per entity: an entity applies the optional Feature [Audit Trail](../../optional-features/data/audit-trail.md), driven by a business rule or use case that asks for it. Its options give the depth: which audit fields (`created`, `createdBy`, `updated`, `updatedBy`), and `history` (`none`: the fields only; `state`: the state's history; `full`: an `<entity>_history` table or an append-only change log), recorded in the Storage View.

## Audit

- For each entity applying Audit Trail: are the audit fields and history its options ask for present, set on the write path (marked), and not editable through the application?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on server

Auditing is not just a schema fact — the write path **sets** the audit fields. The entity's
repository update (the mutation path) sets `updated_at`/`updated_by` (and insert sets
`created_*`), and the site carries the inline marker `// MDE: audit-history — …` (see
`source-trace-header`). A `created_at` column that no write populates is a dead column, not
auditing.
