---
type: verification-view
title: Verification — application-design
---

# Verification — application-design — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the application-design target: these check blocks live
     HERE and nowhere else. targets/design\application-design.md holds the
     generation behavior; targets/audit/application-design.md holds the audit concerns. -->

### Design in catalog terms  `[feature: design-in-catalog-terms]`

- `design-in-catalog-terms.1` Does every capability design apply only terms the catalog defines, each to what it applies to and with only its options, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?

### Engineering for reuse  `[feature: engineering-for-reuse]`

- `engineering-for-reuse.1` Does every term a built capability applies have a description, an `implementedBy` that exists, and a passing scenario tagged `@term:<id>` (`mde verify`, Terms row)? Does no term have a second implementation?
- `engineering-for-reuse.2` Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?
