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

### Capability vertical slices (source)  `[feature: capability-vertical-slices]`

- `capability-vertical-slices/slices-live` [server · check] Is every slice live: mutations persist and the log shows the full route-to-query path (`mde verify`, Live slices row)?
  ```check
  Given the application has backend source
  Then the API suite's server log must show its requests, each with a correlation id
  ```
- `capability-vertical-slices/layers-kept` [server · lint] Does each capability have a source folder of its own holding its slice (a route, a service, and a repository, each real code naming the capability's entities, never a placeholder), with data access (the database driver, SQL) only in the data layer and never in a route (`mde verify`, Slices and layers row)?
  ```check
  Given the application has backend source
  ```
- `capability-vertical-slices/shared-independent` [server · lint] Where the stack has compile-time modules, is the shared code its own module that every slice depends on and that depends on no slice?
- `capability-vertical-slices/slices-isolated` [server · lint] Does each slice reach another capability only through that capability's service, never importing its repository or other internals?

### Engineering for reuse  `[feature: engineering-for-reuse]`

- `engineering-for-reuse/features-implemented-once` [server · lint] Is every Feature the application applies implemented once, with no second implementation, and duplicated code below the threshold (`mde verify`, Reuse row)? That each promise is proven on each object that applies it is [Optional Feature realization](../../features/application-design/aspect-realization.md)'s.
  ```check
  Given the application has backend source
  ```
- `engineering-for-reuse/no-runtime-specs` [server · lint] Outside the MDE runtime, does the application's source never read `specs/` (or a copy of the design shipped with it) at runtime, and hold no records as untyped dictionaries where the model gives a type?
- `engineering-for-reuse/typed-boundaries` [server · lint] Does every route and service take and return the typed request and response of its operation, never an untyped JSON body, with the API contract produced from those types?
- `engineering-for-reuse/rules-in-domain` [server · lint] Is every business rule a method of the entity it concerns or a named unit of its own, unit-tested without the database, and none written inline in a service?

### Logging  `[feature: logging]`

- `logging/one-logger` [server · lint] Is there one shared logger, with no console output elsewhere in the backend, and does it write `correlationId` and `principalId` (`mde verify`, Logging row)?
  ```check
  Given the application has backend source
  ```

### Source traceability  `[feature: source-trace-header]`

- `source-trace-header/operations-marked` [server · lint] Does every implemented entity operation carry the `// MDE: <entity>.<op>` marker at its route, service, and repository (`mde verify`, Operation markers row)?
  ```check
  Given the application has backend source
  ```

### Stack-conformant source  `[feature: stack-conformant-source]`

- `stack-conformant-source/stack-dependencies` [server · check] Are the declared stack's choices (backend, database, frontend, UI, build) among the application's dependencies (`mde verify`, Stack conformance row)?
  ```check
  Given the application has backend source
  Then the application's dependencies must be its stack's
  ```
- `stack-conformant-source/no-placeholders` [server · lint] Is no `TODO`, `FIXME`, or "not implemented" left in shipped source (`mde verify`, No placeholders row)?
  ```check
  Given the application has backend source
  ```
