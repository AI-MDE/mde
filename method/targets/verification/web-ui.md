---
type: verification-view
title: Verification — web-ui
---

# Verification — web-ui — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the web-ui target: these check blocks live
     HERE and nowhere else. targets/app\web-ui.md holds the
     generation behavior; targets/audit/web-ui.md holds the audit concerns. -->

### Web UI checks across Features  `[feature: web-ui-checks]`

- `web-ui-checks/pages-built` [web-ui · check] Is every page the application reports in its page inventory built, reading the real API (`mde verify`, Pages built row)?
  ```check
  Then every page reported must be built on the real API
  ```
- `web-ui-checks/specs-on-pages` [web-ui · check] Is every entity, operation, and use case of the Specs on a page (`mde verify`, Specs on pages row)?
  ```check
  Then every entity, operation, and use case of the Specs must be on a page
  ```
