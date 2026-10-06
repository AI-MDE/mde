---
type: verification-view
title: Verification — server
---

# Verification — server — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the server target: these check blocks live
     HERE and nowhere else. targets/app\server.md holds the
     generation behavior; targets/audit/server.md holds the audit concerns. -->

### Runtime automation integration  `[feature: app-runtime-scripts]`

- Are the runtime scripts declared by role, each doing what it says, with unsupported ones visible? Is every applicable operation mapped to its command, with destructive resets kept apart?

### Application start and health contract  `[feature: app-start-contract]`

- Does one invocation, from a fresh clone, bring up the application's own database and start all components, does health identify the application and its failing dependencies, does a second start stop the application's own previous run and start afresh, and is a port held by anything else reported and left alone?

### Base-path routing — one model for dev and Apache deploy  `[feature: base-path-routing]`

- Do the web application and API run under a configurable base path, with a same-origin, folder-relative API base, no silent empty fallback, and no hard-coded CORS origin, working the same behind the development proxy and in production?

### Boundary validation  `[feature: boundary-validation]`

- Is validation explicit and deterministic at the API, UI, and business-rule boundaries?

### Capability vertical slices (source)  `[feature: capability-vertical-slices]`

- Is source organized by capability slice, with shared code factored out, one module per layer, thin routes, logic in services, and data access only in repositories?

- Is every slice live: mutations persist and the log shows the full route-to-query path?

### Engineering for reuse  `[feature: engineering-for-reuse]`

- Does every term a built capability applies have an `implementedBy` that exists, and no term a second implementation (`mde verify`, Reuse row)?
- Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?

### Application configuration contract  `[feature: env-contract]`

- Are required configuration values documented and validated, and are secrets kept out of source, browser payloads, and logs?
- Is every port, and every address between tiers, set in the project-root `.env` and listed in `.env.example`, with no port hard-coded in source, scripts, or tool configuration?

### Logging  `[feature: logging]`

- Is there one shared structured logger, logging every request boundary and every caught error, with `correlationId` and `principalId` on request lines and a configurable destination?

### Source traceability  `[feature: source-trace-header]`

- Does every implemented entity operation carry the `// MDE: <entity>.<op>` marker at its route, service, and repository?

### Stack-conformant source  `[feature: stack-conformant-source]`

- Does source follow the declared stack and conventions, with one error and logging pattern, and no silent placeholder code?

### Discoverable application operations  `[feature: standard-root-operations]`

- Is every applicable operation mapped to its command, reporting failure truthfully, with destructive resets kept apart?

### Thin routes, fat services  `[feature: thin-routes-fat-services]`

- Are routes thin, with logic in services and data access only in repositories?
