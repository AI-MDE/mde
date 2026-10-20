---
type: feature
kind: build
id: runnable-migrate-seed
title: Runnable migrate/seed (no orphaned SQL)
origin: mde
impacts:
  - persistence
default: n/a
---

# Runnable migrate/seed (no orphaned SQL)

## Purpose

A fresh clone brings its database up with the project's own tooling: migrations and seeds are
**runnable through the project**, not just present as files, and the database is created when it
is missing.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence

- Migrations and seeds are runnable through the project, never just present as files: scripts (or the stack's equivalent) for `migrate`, `seed`, and `db:reset`, backed by a real migration tool or a committed runner, and a documented one-command bring-up (install, migrate, seed, start). Migration or seed files that nothing applies are orphaned SQL, a defect even when correct.
- The database itself is created by the project, never left to the user: `mde:start` (or a `db:create` step it runs first) creates the configured database when it is missing, safely when it already exists, with the configured credentials, then migrates and seeds. On a database server the project does not own (a local or shared PostgreSQL rather than its own container), `db:create` also creates the configured login when it is missing, with the configured password and the right to create databases, and makes it the owner of the database it creates. For that one step it connects with administrator credentials from optional `.env` settings (`DB_ADMIN_USER`, `DB_ADMIN_PASSWORD`, documented in `.env.example` and used for nothing else); the application itself always runs as the configured login. It never changes an existing login or its password. Without administrator credentials and with the login missing, it stops and prints the statement an administrator runs, the password left as a placeholder. When the database server is unreachable or the credentials fail, it says so with the exact host, port, and database tried (never the password) and stops.
- When the application has sign-in, the seed's development accounts are listed in the App area's `data/accounts.md`, written with the seed and kept in step with it: one table, `Email | Password | Role`, the accounts fictional and for development only. The Workbench's App view shows it, so nobody has to read the seed or the tests to sign in.
- Schema auto-synchronization (an ORM's `synchronize`, auto-migrate on start) is not a migration: it does not version changes, cannot be reviewed, and may drop data. Use real migrations.
- **The seed reports what it loaded.** Every seed run writes `evidence/built/seed.json`, replacing the last: when it ran, and for each entity the rows it loaded (`{ "producedAt": "…", "entities": { "Customer": 3, "ServiceRequest": 5 } }`). Sample data covers every entity of the Specs in the Goal's scope, connected as the business connects them, so every page and use case has something to show; an entity the seed leaves empty is a gap the Evidence shows (`mde verify`, Seed data).
- **Each run replaces its log.** `evidence/tests/logs/migrate.log` and `seed.log` hold the latest run only, ending with its exit (`exit 0`), never the history of earlier runs (Git keeps that). `mde verify` reads the last run from them (Migrations).

## Verify

- `fresh-clone-starts` [persistence · test] From a fresh clone with no database, does `mde:start` create the database, migrate, seed, and start, with no manual step? On a server the project does not own, does `db:create` create a missing login from the administrator settings, and without them name the statement to run? Is the schema built by migrations rather than auto-synchronization?
- `migrations-run` [persistence · check] With a database: did the last migration run succeed, its log holding that run only (`mde verify`, Migrations)?
  ```check
  Given the application declares a database
  Then the last migration run must have passed, its log holding that run only
  ```
- `seed-covers-entities` [persistence · check] With a database: did the last seed load rows for every entity of the Specs in the Goal's scope, as `evidence/built/seed.json` reports (`mde verify`, Seed data: every entity, not some)?
  ```check
  Given the application declares a database
  Then the last seed must have loaded every entity in scope
  ```

## Audit

- Is there a runnable path to apply migrations and seeds and a one-command bring-up, with no orphaned SQL?
- When the application has sign-in, does `data/accounts.md` in the App area list the seeded accounts (email, password, role) as the seed creates them?
