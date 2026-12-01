---
type: verification-view
title: Verification — architecture
---

# Verification — architecture — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the architecture target: these check blocks live
     HERE and nowhere else. targets/design\architecture.md holds the
     generation behavior; targets/audit/architecture.md holds the audit concerns. -->

### Content  `[feature: architecture-content]`

- `architecture-content/decisions-stated` [architecture · check] Is every architecture decision (each leaf section) stated, none left as an empty heading (`mde verify`, Architecture decisions row)?
  ```check
  Given the application has an architecture
  Then every architecture decision must say something
  ```
- `architecture-content/decisions-audited` [architecture · check] Has a second agent audited every architecture decision, its realization in the code judged with a witness (`mde verify`, Architecture audit row)?
  ```check
  Then every architecture decision must be audited
  ```

### Diagrams  `[feature: architecture-diagrams]`

- `architecture-diagrams/architecture-interaction-diagrams` [architecture · check] Is the architecture diagram delivered with the architecture, in `specs/architecture/diagrams/`, and any interaction diagram there current (`mde verify`, Architecture diagrams row)?
  ```check
  Then every diagram the Method requires of the architecture must be delivered, and every rendered SVG current
  ```

### Propose and confirm  `[feature: architecture-resolve-selections-into-specs]`

- `architecture-resolve-selections-into-specs/overview-resolved` [architecture · check] Does the overview name a stack of the Method and Targets the Method has, with no placeholder (TBD, TODO, "not yet decided") left in the architecture (`mde verify`, Architecture overview row)?
  ```check
  Given the application has an architecture
  Then the architecture overview must name a stack and Targets of the Method, and the architecture leave no placeholder
  ```

### OKF compliance  `[feature: okf-compliance]`

- `okf-compliance/okf-architecture` [architecture · check] Is every architecture Spec as the OKF profile requires, its links resolving (`mde verify`, OKF compliance row)?
  ```check
  Then every `architecture` Spec must be as the OKF profile requires
  ```
