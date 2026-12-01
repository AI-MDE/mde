---
type: feature
kind: build
id: persistence-integration-test
title: Persistence integration test (real schema, no mocked DB)
origin: mde
impacts:
  - persistence
default: n/a
---

# Persistence integration test (real schema, no mocked DB)

## Purpose

Persistence is proven against a **real** schema, not a mocked/fake pool. Mocks pass even when
the SQL is invalid or columns do not match. Faking the project's own database is banned.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

- Persistence is proven against the real database, never a mock of it: the real migrations and seed applied to an isolated database, real queries through the real driver (a write and read-back per entity, and each constraint the schema declares). Mocking a genuinely external service is fine.
- After migrating, the schema is dumped with the stack's own tooling (`db:schema-dump`) and compared with each touched entity's design, saved in `evidence/tests/`.

## Verify

- `schema-dump-complete` [persistence · ask] Does the schema dump show every touched entity's tables and columns, and does the down migration apply cleanly?

## Audit

- Does an integration test run real migrations and real repository queries against the one reset database, with no faked database and no in-process server or reset?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on testing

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
