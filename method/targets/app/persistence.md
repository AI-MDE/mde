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

## Rules

### Schema and migrations

- The schema follows the confirmed entity model and each entity's Storage View. Foreign keys and constraints are deliberate and aligned with the design; behavior specific to the database technology is documented when used.
- Use the selected migration tooling: ordered, version-controlled changes, validated against the physical design. Plan a rollback or forward-recovery approach fit for each change; not every destructive change has a safe automatic down migration. Keep sample loading apart from production migration.
- Each migration applies atomically: its schema statements and the record marking it applied take effect together or not at all. A migration that fails part-way leaves the database as if it never ran. A real migration tool gives this; a hand-written runner must too.
- Migrations and seeds are runnable through the project, never just present as files: scripts (or the stack's equivalent) for `migrate`, `seed`, and `db:reset`, backed by a real migration tool or a committed runner, and a documented one-command bring-up (install, migrate, seed, start). Migration or seed files that nothing applies are orphaned SQL, a defect even when correct.

### Seed data

Load the [sample data](../design/application-design.md#sample-data) through the selected seed location and a repeatable mechanism, preserving relationships, governed values, and business constraints. Seed loading never replaces unrelated operational records.

### Audit history

For each entity the design marks as audited, the schema has the declared audit fields (`created_at`, `created_by`, `updated_at`, `updated_by` at least) and, when full history is required, the history table or change log. The write path sets them: inserts set the `created_*` fields and updates the `updated_*` fields, in the repository, marked `// MDE: audit-history`. History is written on the same path as the mutation (trigger, repository hook, or service step) so a normal write cannot bypass it. Audit and history rows are not editable through the application. A `created_at` column that no write fills is dead, not auditing.

### Optimistic locking

For each entity the design marks as concurrently editable, the schema has its version column (added with a sane default for existing rows). Every update is conditioned on the version the client read (`WHERE id = ? AND version = ?`) and increments it, at a repository statement marked `// MDE: optimistic-locking`. An update that changes no row means the record changed underneath: a conflict, returned to the caller as a conflict response (HTTP 409 or equivalent) carrying the current state, never a silent no-op or a 200. The chain is schema column, repository guard, service conflict, API 409, conflict test.

### Proving it against a real database

Persistence is proven against a real schema, never a mock: mocks pass even when the SQL is invalid or the columns do not match.

- At least one integration test applies the real migrations and seeds to an isolated real database (a local instance of the stack's own database, a test container, or an embedded equivalent) and runs a real repository query through the real driver: an insert and read-back per table-owning capability, plus constraint and foreign-key behavior where defined.
- The test harness resets the one configured database (migrate, then seed) and points API and repository tests at it before application modules load. A stale, unreset database is not verification.
- Tests are consumers: they call the application already running and the one database; they never start their own server or reset the database in-process.
- Faking the project's own database (a stub query returning canned rows, an in-memory stand-in) is a failure to remove, not to supplement. Mocking a genuinely external service is fine.
- After applying the up migration, dump the real schema with the stack's own tooling (`db:schema-dump`) and read it against every touched entity's Storage View: each declared table exists, with every declared column. Save the dump in `evidence/tests/` with the table-by-table comparison. The design's static check shows a migration declares a table; this shows the database has it.
- Apply the paired down migration too: it rolls back without error and, where non-destructive, restores the prior state.
- Test migration paths on controlled data, including upgrades from an existing state and intentional constraints; record actual execution and recovery limits.

## Checks

- Is `db-report.json` present, healthy, and listing every table the migrations declare?
- Do migrations realize the physical design without unintended data loss, applying atomically, ordered, and repeatable, with recovery explicit?
- Is there a runnable path to apply migrations and seeds and a one-command bring-up, with no orphaned SQL?
- Does seed data preserve relationships and constraints, load repeatably, and leave operational records alone?
- For audited entities: are the audit fields and history present, set on the write path (marked), and not editable through the application?
- For concurrently editable entities: are updates version-guarded and incrementing (marked), and does a mismatch return a conflict with the current state?
- Does an integration test run real migrations and real repository queries against the one reset database, with no faked database and no in-process server or reset?
- Does the schema dump show every touched entity's tables and columns, and does the down migration apply cleanly?
