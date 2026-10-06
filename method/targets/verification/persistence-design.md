---
type: verification-view
title: Verification — persistence-design
---

# Verification — persistence-design — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the persistence-design target: these check blocks live
     HERE and nowhere else. targets/design\persistence-design.md holds the
     generation behavior; targets/audit/persistence-design.md holds the audit concerns. -->

### Audit history  `[feature: audit-history]`

- For audited entities: are the audit fields and history present, set on the write path (marked), and not editable through the application?

### Design in catalog terms  `[feature: design-in-catalog-terms]`

- Does every capability design apply only terms the catalog defines, each to what it applies to and with only its options, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?
- Is there no design prose left outside the catalog's meanings and the design decisions, and no term defined twice under two names?

### Optimistic locking  `[feature: optimistic-locking]`

- For concurrently editable entities: are updates version-guarded and incrementing (marked), and does a mismatch return a conflict with the current state?

- Does the design name each audited entity and its depth, and each concurrently editable entity and its version token (or say why it has none)?

### persistence-design rules  `[feature: persistence-design-rules]`

- Are keys, lifecycle, and the selected aspects' realizations explicit?
- Does the actual database agree with the mapping (a schema dump read against the Storage Views)?
- Does the physical data model diagram account for every business entity and agree with the schema?

### Schema from entities  `[feature: schema-from-entities]`

- For each touched entity, does a migration create its Storage View table with every declared column (`create table` and its columns against the entity's Storage View)?

- Do APIs and services avoid leaking raw database details?

### Physical data realization  `[feature: storage-view-model]`

- Does the physical mapping preserve the logical meaning and the required constraints?
- Does each persisted entity's storage follow from the catalog's convention, its terms, and its capability design's overrides, with no table or column listed that the convention already gives? Does every attribute have exactly one column, and does every other column say what it is (key, foreign key, audit, version)?
