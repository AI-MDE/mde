---
type: verification-view
title: Verification — persistence
---

# Verification — persistence — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the persistence target: these check blocks live
     HERE and nowhere else. targets/app\persistence.md holds the
     generation behavior; targets/audit/persistence.md holds the audit concerns. -->

### Engineering for reuse  `[feature: engineering-for-reuse]`

- `engineering-for-reuse.1` Does every term a built capability applies have a description, an `implementedBy` that exists, and a passing scenario tagged `@term:<id>` (`mde verify`, Terms row)? Does no term have a second implementation?
- `engineering-for-reuse.2` Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?

### Persistence checks across Features  `[feature: persistence-checks]`

- `persistence-checks.1` Is `db-report.json` present, healthy, and listing every table the migrations declare?

### Persistence integration test (real schema, no mocked DB)  `[feature: persistence-integration-test]`

- `persistence-integration-test.1` Does the schema dump show every touched entity's tables and columns, and does the down migration apply cleanly?

### Runnable migrate/seed (no orphaned SQL)  `[feature: runnable-migrate-seed]`

- `runnable-migrate-seed.1` From a fresh clone with no database, does `mde:start` create the database, migrate, seed, and start, with no manual step? Is the schema built by migrations rather than auto-synchronization?
