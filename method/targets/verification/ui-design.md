---
type: verification-view
title: Verification — ui-design
---

# Verification — ui-design — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the ui-design target: these check blocks live
     HERE and nowhere else. targets/design\ui-design.md holds the
     generation behavior; targets/audit/ui-design.md holds the audit concerns. -->

### Complete design in JSON  `[feature: complete-design-json]`

- `complete-design-json/design-pages` [ui-design · check] Is every page of the page set designed in exactly one capability, with roles, fields, and actions that exist (roles in the requirements, fields on its entity, actions as `Entity.operation`), and does every operation a use case changes data with appear as an action of one of its pages, so its actors can carry it out?
  ```check
  Then every `page` of the page set must be designed in exactly one capability
  And every designed `page` must name only existing roles, fields, and actions
  And every operation a designed `use-case` changes data with must be an action of one of its pages
  ```

### Navigation diagram  `[feature: ui-design-navigation-diagram]`

- `ui-design-navigation-diagram/navigation-drawn` [ui-design · check] With a user interface, is the navigation diagram delivered, in `specs/design/diagrams/` (`mde verify`, Navigation diagram row)?
  ```check
  Then every diagram the Method requires of the navigation must be delivered, and every rendered SVG current
  ```

### Operation coverage  `[feature: ui-design-operation-coverage]`

- `ui-design-operation-coverage/use-cases-proven` [ui-design · check] Is every use case, and every operation it invokes, proven by a test scenario tagged with the use case or the `entity.op` (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```

### The page set  `[feature: ui-design-the-page-set]`

- `ui-design-the-page-set/page-set-recorded` [ui-design · check] With a user interface: is the page set recorded in `specs/design/page-set.md`, the pages the built ones are measured against (`mde verify`, Page set row)?
  ```check
  Given the application has a user interface
  Then the page set must be recorded in specs/design/page-set.md
  ```
