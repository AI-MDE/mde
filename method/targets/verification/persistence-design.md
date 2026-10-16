---
type: verification-view
title: Verification — persistence-design
---

# Verification — persistence-design — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the persistence-design target: these check blocks live
     HERE and nowhere else. targets/design\persistence-design.md holds the
     generation behavior; targets/audit/persistence-design.md holds the audit concerns. -->

### Complete design in JSON  `[feature: complete-design-json]`

- `complete-design-json/design-storage` [persistence-design · check] With a database: does the database have exactly the tables, columns, types, nullability, keys, and foreign keys the designs state (`mde verify`, Schema row)?
  ```check
  Given the application has a database
  Then every designed `entity` must agree with the database
  ```

### persistence-design rules  `[feature: persistence-design-rules]`

- `persistence-design-rules/database-matches-mapping` [persistence-design · check] Does the actual database agree with the mapping (a schema dump read against the Storage Views)?
  ```check
  Given the application has a database
  Then every designed `entity` must agree with the database
  ```
- `persistence-design-rules/physical-model-drawn` [persistence-design · check] Once there is a design, is the physical data model diagram delivered, and current if rendered from DOT (`mde verify`, Physical data model row)?
  ```check
  Then every diagram the Method requires of the physical data model must be delivered, and every rendered SVG current
  ```

### Schema from entities  `[feature: schema-from-entities]`

- `schema-from-entities/migration-per-entity` [persistence-design · check] For each touched entity, does a migration create its Storage View table with every declared column (`create table` and its columns against the entity's Storage View)?
  ```check
  Given the application has a database
  Then every designed `entity` must agree with the database
  ```
