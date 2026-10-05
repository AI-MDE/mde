---
type: verification-view
title: Verification — persistence
---

# Verification — persistence — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the persistence target: these check blocks live
     HERE and nowhere else. targets/app\persistence.md holds the
     generation behavior; targets/audit/persistence.md holds the audit concerns. -->

### Audit history  `[feature: audit-history]`

- For audited entities: are the audit fields and history present, set on the write path (marked), and not editable through the application?

### Constraints and keys  `[feature: constraints-and-keys]`

- Are keys and constraints deliberate and aligned with the design, with technology-specific behavior documented?

### Meaningful sample and seed data  `[feature: meaningful-seed-data]`

- Does seed data preserve relationships and constraints, load repeatably, and leave operational records alone?

- Does sample data exist for the scope, connected, realistic, consistent with the model, with rejection inputs kept apart, and loadable as documented?

### Optimistic locking  `[feature: optimistic-locking]`

- For concurrently editable entities: are updates version-guarded and incrementing (marked), and does a mismatch return a conflict with the current state?

- Does the design name each audited entity and its depth, and each concurrently editable entity and its version token (or say why it has none)?

### Persistence checks across Features  `[feature: persistence-checks]`

- Is `db-report.json` present, healthy, and listing every table the migrations declare?

### Persistence integration test (real schema, no mocked DB)  `[feature: persistence-integration-test]`

- Does an integration test run real migrations and real repository queries against the one reset database, with no faked database and no in-process server or reset?
- Does the schema dump show every touched entity's tables and columns, and does the down migration apply cleanly?

### Runnable migrate/seed (no orphaned SQL)  `[feature: runnable-migrate-seed]`

- Is there a runnable path to apply migrations and seeds and a one-command bring-up, with no orphaned SQL?
- When the application has sign-in, does `data/accounts.md` in the App area list the seeded accounts (email, password, role) as the seed creates them?
- From a fresh clone with no database, does `mde:start` create the database, migrate, seed, and start, with no manual step? Is the schema built by migrations rather than auto-synchronization?

### Versioned migrations  `[feature: versioned-migrations]`

- Do migrations realize the physical design without unintended data loss, applying atomically, ordered, and repeatable, with recovery explicit?
