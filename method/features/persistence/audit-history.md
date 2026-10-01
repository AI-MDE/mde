---
type: feature
id: audit-history
title: Audit history
origin: mde
impacts:
  - persistence-design
  - persistence
  - server
default: n/a
---

# Audit history

## Purpose

When the business needs to know **who changed what, when** (and optionally the before/after),
the entity carries audit fields and/or a history trail — deliberately, per the design, not as
an accidental side effect.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence-design

An entity that requires auditing declares it in design: the **audit fields** it carries
(`created_at` / `created_by` / `updated_at` / `updated_by` at minimum) and, when full change
history is required, a **history mechanism** (a `<entity>_history` table or an append-only
change log) — recorded in the `## Storage View`. Auditing is opt-in per entity and driven by a
business rule or use case that asks for it; the design names which entities are audited and to
what depth (fields-only vs. full history).

## Impact on persistence

The schema realizes the declared audit fields and, where full history is required, the history
table / change-log with the captured columns. History is written on the same path as the
mutation (trigger, repository hook, or service step) so it cannot be bypassed by a normal write.
Audit/history rows are not editable through the app.

## Checks

- For each entity the design marks as audited, are the declared audit fields present in the
  schema (and the history table/log present when full history is required)?
  · evidence: schema/migrations vs. the audited-entity list in design
  · when: static
- Is history written on the mutation path (not optional/bypassable), and are audit rows not
  app-editable?
  · evidence: repository/trigger/service write path
  · when: static

## Impact on server

Auditing is not just a schema fact — the write path **sets** the audit fields. The entity's
repository update (the mutation path) sets `updated_at`/`updated_by` (and insert sets
`created_*`), and the site carries the inline marker `// MDE: audit-history — …` (see
`source-trace-header`). A `created_at` column that no write populates is a dead column, not
auditing.
