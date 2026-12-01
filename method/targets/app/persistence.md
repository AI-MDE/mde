---
type: target
id: persistence
title: Persistence
applies_when:
  - the work creates or changes migrations, seeds, repositories, or anything else that touches the database
stage: backend
needs:
  - database
---

# Persistence

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What good persistence looks like, and how to prove it: the schema, migrations, seed data, and data access that realize the [persistence design](../design/persistence-design.md), proven against a real database. Persistence reflects the entity model without making entities artificially owned by one capability.

It governs: Migrations, seed data, repositories, and the database they produce.

## Outputs

| Output | Where | When |
|---|---|---|
| Migrations | the stack's migration location (for example `db/migrations/`) | per schema change |
| Seed data | the project's seed location | always |
| Repositories | each capability's slice | per persistence-owning capability |
| Database report (`db-report.json`) | `evidence/tests/` | always |

The database report is a captured `mde:db-report` run against the live database (health, schema summary, detail): the proof the database is real. Its health must show `pass` and its summary must list the tables the migrations declare; a failing report, or an empty schema where tables were declared, is a blocker.

## Evidence

The rows of the Evidence Package this Target owns: what `mde verify` measures and reports for it, each by its id. Tools take a row's title and what it proves from here.

| Row | Title | Proves | Needs |
|---|---|---|---|
| migrations | Migrations | The last migration run succeeded, and its log holds that run only. | database |
| seed-data | Seed data | The last seed loaded rows for every entity of the Specs in the Goal's scope. | database |
| schema | Schema | Entities, their storage, and the database agree. | — |
| storage-tested | Storage tested | Each entity's writes are read back from the database itself by a passing test, not only from the API's answer. | database |

## Composed behavior

### Audit history  `[feature: audit-history]`

For each entity that applies the optional Feature [Audit Trail](../../optional-features/data/audit-trail.md), the schema has the audit fields its options ask for (`created_at` and `updated_at` by default; `created_by` and `updated_by` when `createdBy` and `updatedBy` are on) and, when its `history` is `state` or `full`, the history table or change log. The write path sets them: inserts set the `created_*` fields and updates the `updated_*` fields, in the repository, marked `// MDE: audit-history`. History is written on the same path as the mutation (trigger, repository hook, or service step) so a normal write cannot bypass it. Audit and history rows are not editable through the application. A `created_at` column that no write fills is dead, not auditing.

### Constraints and keys  `[feature: constraints-and-keys]`

- The schema follows the confirmed entity model and each entity's Storage View. Foreign keys and constraints are deliberate and aligned with the design; behavior specific to the database technology is documented when used.

### Engineering for reuse  `[feature: engineering-for-reuse]`

- Storage names come from the model; no repository restates a table or column name the model gives.

### Meaningful sample and seed data  `[feature: meaningful-seed-data]`

Load the [sample data](../../features/persistence/meaningful-seed-data.md) through the selected seed location and a repeatable mechanism, preserving relationships, governed values, and business constraints. Seed loading never replaces unrelated operational records.

### Optimistic locking  `[feature: optimistic-locking]`

For each entity that applies the optional Feature [Optimistic Concurrency](../../optional-features/data/optimistic-concurrency.md) (in its requirements or its design), the schema has its version column (its `versionField`, `version` by default; added with a sane default for existing rows). Every update is conditioned on the version the client read (`WHERE id = ? AND version = ?`) and increments it, at a repository statement marked `// MDE: optimistic-locking`. An update that changes no row means the record changed underneath: a conflict, returned to the caller as a conflict response (HTTP 409 or equivalent) carrying the current state, never a silent no-op or a 200. The chain is schema column, repository guard, service conflict, API 409, conflict test.

### Persistence integration test (real schema, no mocked DB)  `[feature: persistence-integration-test]`

- Persistence is proven against the real database, never a mock of it: the real migrations and seed applied to an isolated database, real queries through the real driver (a write and read-back per entity, and each constraint the schema declares). Mocking a genuinely external service is fine.
- After migrating, the schema is dumped with the stack's own tooling (`db:schema-dump`) and compared with each touched entity's design, saved in `evidence/tests/`.

### Runnable migrate/seed (no orphaned SQL)  `[feature: runnable-migrate-seed]`

- **Runnable, not just present:** `migrate`, `seed` and `db:reset` scripts backed by a real migration tool (never schema auto-sync), and a one-command bring-up. Migration or seed files nothing applies are a defect.
- **The project creates its database.** `mde:start` (or a `db:create` step it runs first) creates the configured database when missing, then migrates and seeds. On a server it does not own, `db:create` also creates the configured login when missing (owner of the database, allowed to create databases), connecting for that step only with `DB_ADMIN_USER` / `DB_ADMIN_PASSWORD` from `.env` (documented in `.env.example`); it never changes an existing login. Without them, it prints the statement an administrator runs. When the server is unreachable or the credentials fail, it names the host, port and database tried (never the password) and stops.
- **Development accounts**, when the application has sign-in, are listed in `data/accounts.md` (`Email | Password | Role`), kept with the seed; the Workbench shows it.
- **Reported:** each seed run writes `evidence/built/seed.json` (`{ "producedAt", "entities": { "<Entity>": <rows> } }`), covering every entity in scope, connected as the business connects them; `evidence/tests/logs/migrate.log` and `seed.log` hold the latest run, ending with its exit.

### Versioned migrations  `[feature: versioned-migrations]`

- Migrations are ordered, versioned, and atomic (a failed one leaves the database as if it never ran), with the recovery limits of each destructive change known; sample data loads apart from them.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/persistence.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
