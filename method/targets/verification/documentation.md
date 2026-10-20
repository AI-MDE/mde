---
type: verification-view
title: Verification — documentation
---

# Verification — documentation — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the documentation target: these check blocks live
     HERE and nowhere else. targets/app\documentation.md holds the
     generation behavior; targets/audit/documentation.md holds the audit concerns. -->

### User guide (whole-system, end-user)  `[feature: user-guide]`

- `user-guide/guides-written` [documentation · check] Is every guide the application needs written in the App area's `docs/`: the user guide with a user interface, the admin guide with roles, the operations guide when the architecture says how it is deployed (`mde verify`, Documentation row)?
  ```check
  Then every guide the application needs must be written
  ```

- `user-guide/guide-page-sections` [documentation · check] Does the user guide have a section for every designed page, anchored by its page-set id (`mde verify`, Documentation row)?
  ```check
  Then every designed `page` must have its section in the user guide
  ```
