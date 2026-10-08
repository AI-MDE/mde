---
type: verification-view
title: Verification — server
---

# Verification — server — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the server target: these check blocks live
     HERE and nowhere else. targets/app\server.md holds the
     generation behavior; targets/audit/server.md holds the audit concerns. -->

### Application start and health contract  `[feature: app-start-contract]`

- `app-start-contract/one-command-start` Does one invocation, from a fresh clone, bring up the application's own database and start all components, does health identify the application and its failing dependencies, does a second start stop the application's own previous run and start afresh, and is a port held by anything else reported and left alone?

### Capability vertical slices (source)  `[feature: capability-vertical-slices]`

- `capability-vertical-slices/slices-live` Is every slice live: mutations persist and the log shows the full route-to-query path?

### Engineering for reuse  `[feature: engineering-for-reuse]`

- `engineering-for-reuse/terms-implemented-once` Does every Feature a built capability applies have an `implementedBy` that exists, and every promise a passing scenario tagged `@feature:<id>/<promise>` on each object that applies it (`mde verify`, Features row)? Does no Feature have a second implementation?
- `engineering-for-reuse/model-declared-once` Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?

### Application configuration contract  `[feature: env-contract]`

- `env-contract/env-declares-source` Does `.env` declare `SERVER_SOURCE` and `API_BASE`, and, with the application's own backend, is `SERVER_SOURCE` `api` with no frontend code calling the MDE runtime (`mde verify`, Server source row)?

### Source traceability  `[feature: source-trace-header]`

- `source-trace-header/operations-marked` Does every implemented entity operation carry the `// MDE: <entity>.<op>` marker at its route, service, and repository?
