---
type: feature
id: persistence-integration-test
title: Persistence integration test (real schema, no mocked DB)
origin: mde
impacts:
  - persistence
  - testing
default: n/a
---

# Persistence integration test (real schema, no mocked DB)

## Purpose

Persistence is proven against a **real** schema, not a mocked/fake pool. Mocks pass even when
the SQL is invalid or columns do not match. Faking the project's own database is banned.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

A work touching `db/migrations/*` or `db/seeds/*` must be exercised against a real schema, not
mocks. A persistence layer exercised only through mocks is unverified.

## Impact on testing

At least one integration test **applies the real migrations** (and seeds) to an isolated
real/ephemeral test database or schema (a local instance of the stack's own database, a test
container, or an embedded equivalent) and runs a **real repository query** through the real
driver: at least one insert->read
round-trip per table-owning capability, plus a constraint/FK behavior where defined.

The test harness must reset the **one** `DATABASE_URL` (migrate then seed) and point API
and repository tests at it before app/database modules are imported (see [env-contract](../server/env-contract.md)).
A stale, unreset database is not valid verification.

Faking the project's own DB (a stub `query()` returning canned rows, an in-memory stand-in) is a
verification failure and must be removed, not supplemented. Mocking a genuinely external service
is fine.

## Checks

- **Static - no faked DB:** no repository/persistence test fakes the project's own database.
  - evidence: test source review
  - when: static
- **Static - test is a pure consumer:** the integration test does not boot its own app tier
  (`createApp()`/`express()`/`.listen(...)`/`new Server`) or reset the database in-process
  (`DROP`/`TRUNCATE TABLE`, `migrate.reset/latest`, `resetDatabase`). Per the `mde:test`
  contract (`app-runtime-scripts`), the test hits the app **already running** (its `baseURL`)
  and the **one** `DATABASE_URL` — it starts no second server or database.
  - evidence: test source review — no in-process server construction or DB reset
  - when: static
- **Required - real integration test:** the suite resets the one `DATABASE_URL` (real
  migrations and seeds applied there), points tests at it, and runs a real repository query
  (insert->read round-trip per table-owning capability). A stale, unreset database is a failure.
  - evidence: integration run output (`work/current/verification/logs/`) + `migrate.log`/`seed.log`
  - when: requires-environment
- **Required - the change actually landed in the DB:** after applying the up migration to the
  isolated target, **generate a real schema dump** via the stack's own `db:schema-dump` operation
  (`tech-stack.md` Operations Map — the command is whatever the chosen database's own tooling
  produces a real, structural schema dump; this method names no database engine) and **read it
  against every touched entity's `## Storage View`**: does each declared
  table exist, with every declared column — i.e. the migration's changes really took place, not
  merely that the SQL ran without error. The static `schema-from-entities` check proves the
  migration *declares* the table; this proves the database *has* it. Save the dump as evidence
  and record the comparison result (table-by-table, column-by-column) in `work/current/verification.md`.
  - evidence: the `db:schema-dump` output saved under `work/current/verification/logs/schema-dump.*`, compared
    against entity Storage Views, with the comparison result recorded in `work/current/verification.md`
  - when: requires-environment
- **Reversibility (down) applies cleanly:** applying the paired **down** migration to the target
  rolls the change back without error (and, where non-destructive, restores the prior state) — the
  down is exercised, not just present.
  - evidence: down-apply output in `work/current/verification/logs/`
  - when: requires-environment
