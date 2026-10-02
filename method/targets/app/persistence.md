---
type: target
id: persistence
title: Persistence
---

# Persistence

What good persistence looks like, and how to prove it: the schema, migrations, seed data, and data access that realize the [persistence design](../design/persistence-design.md), proven against a real database. Persistence reflects the entity model without making entities artificially owned by one capability.

## Applies when

- the work creates or changes migrations, seeds, repositories, or anything else that touches the database.

## Governs

Migrations, seed data, repositories, and the database they produce.

## Outputs

| Output | Where | When |
|---|---|---|
| Migrations | the stack's migration location (for example `db/migrations/`) | per schema change |
| Seed data | the project's seed location | always |
| Repositories | each capability's slice | per persistence-owning capability |
| Database report (`db-report.json`) | `evidence/tests/` | always |

The database report is a captured `mde:db-report` run against the live database (health, schema summary, detail): the proof the database is real. Its health must show `pass` and its summary must list the tables the migrations declare; a failing report, or an empty schema where tables were declared, is a blocker.

## Features

Compiled from the Features that impact this Target (`impacts: [persistence]`). Apply each one's *Impact on persistence* section and its Checks to the outputs in scope.

- [Audit history](../../features/persistence/audit-history.md): When the business needs to know **who changed what, when** (and optionally the before/after), the entity carries audit fields and/or a history trail — deliberately, per the design, not as an accidental side effect.
- [Authentication](../../features/architecture/authentication.md): Establish and maintain the identity of the acting user when authentication is required.
- [Business event recording](../../features/architecture/business-event-recording.md): One **canonical recorder** writes every accepted business event to one append-only **journal**, so a declared fact is recorded the same way wherever it is produced — and so there is one place evidence, audit, and the viewer can read it from.
- [Constraints and keys](../../features/persistence/constraints-and-keys.md): Foreign keys, constraints, and audit/history fields are deliberate and aligned with design — not accidental.
- [Meaningful sample and seed data](../../features/persistence/meaningful-seed-data.md): Provide coherent fictional records that make design, prototyping and verification useful.
- [Optimistic locking](../../features/persistence/optimistic-locking.md): Concurrent updates to the same record must not silently overwrite each other.
- [Persistence integration test (real schema, no mocked DB)](../../features/persistence/persistence-integration-test.md): Persistence is proven against a **real** schema, not a mocked/fake pool.
- [Physical data realization](../../features/persistence/storage-view-model.md): Record how logical entities, relationships and object-specific concerns map to the selected persistence technology.
- [Repository pattern](../../features/architecture/repository-pattern.md): Persistence is reached through **repositories** — a per-capability data-access boundary — so domain/service code never issues raw queries or depends on the driver.
- [Runnable migrate/seed (no orphaned SQL)](../../features/persistence/runnable-migrate-seed.md): Migrations and seeds must be **runnable through the project**, not just present as files — a fresh clone can apply them with the project's own tooling.
- [Schema from entities](../../features/persistence/schema-from-entities.md): Persistence reflects the entity model without making entities artificially owned by one capability — schema follows the confirmed entities, not the other way around.
- [Transaction boundaries](../../features/architecture/transaction-boundaries.md): A use case that performs multiple writes either commits **all** of them or **none** — the transaction boundary is explicit and owned by one layer, not scattered across repositories.
- [Versioned migrations](../../features/persistence/versioned-migrations.md): Evolve persisted structure repeatably while protecting existing data and adopted contracts.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
