---
type: verification-view
title: Verification — persistence
---

# Verification — persistence — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the persistence target: these check blocks live
     HERE and nowhere else. targets/app\persistence.md holds the
     generation behavior; targets/audit/persistence.md holds the audit concerns. -->

### Annotations (notes on pages and records, for end users)  `[feature: annotations]`

- When the application declares `annotations`: can a user annotate an element and a record, see the notes again after reloading, share one, and resolve it; does a note whose element is gone show as detached?
- Does the API follow the interface, and does a user never receive a note on a page or record they cannot view?
- Are notes stored in the application's own database through a migration, and do the ports come from the application's own sign-in and authorization?

### Audit history  `[feature: audit-history]`

- For audited entities: are the audit fields and history present, set on the write path (marked), and not editable through the application?

### Bookmarks (a user's quick access to records)  `[feature: bookmarks]`

- Does every bookmarkable entity's record page have the toggle, and does the Bookmarks list show the user's own bookmarks by label, leading to each record?
- Is a record the user can no longer see shown as unavailable, without revealing its label, and is the API refused for an entity without the `bookmark` aspect?
- Are bookmarks stored per user in the application's database through a migration?

### Constraints and keys  `[feature: constraints-and-keys]`

- Are keys and constraints deliberate and aligned with the design, with technology-specific behavior documented?

### Engineering for reuse  `[feature: engineering-for-reuse]`

- Does every term a built capability applies have an `implementedBy` that exists, and no term a second implementation (`mde verify`, Reuse row)?
- Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?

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
