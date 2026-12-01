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

- **Runnable, not just present:** `migrate`, `seed` and `db:reset` scripts backed by a real migration tool (never schema auto-sync), and a one-command bring-up. Migration or seed files nothing applies are a defect.
- **The project creates its database.** `mde:start` (or a `db:create` step it runs first) creates the configured database when missing, then migrates and seeds. On a server it does not own, `db:create` also creates the configured login when missing (owner of the database, allowed to create databases), connecting for that step only with `DB_ADMIN_USER` / `DB_ADMIN_PASSWORD` from `.env` (documented in `.env.example`); it never changes an existing login. Without them, it prints the statement an administrator runs. When the server is unreachable or the credentials fail, it names the host, port and database tried (never the password) and stops.
- **Development accounts**, when the application has sign-in, are listed in `data/accounts.md` (`Email | Password | Role`), kept with the seed; the Workbench shows it.
- **Reported:** each seed run writes `evidence/built/seed.json` (`{ "producedAt", "entities": { "<Entity>": <rows> } }`), covering every entity in scope, connected as the business connects them; `evidence/tests/logs/migrate.log` and `seed.log` hold the latest run, ending with its exit.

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
