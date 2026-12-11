---
type: verification-view
title: Verification — mdex
---

# Verification — mdex — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the mdex target: these check blocks live
     HERE and nowhere else. targets/app\mdex.md holds the
     generation behavior; targets/audit/mdex.md holds the audit concerns. -->

### Runtime automation integration  `[feature: app-runtime-scripts]`

- `app-runtime-scripts/roles-from-starter` [mdex · check] On the runtime: is every role declared, each the App Runner's?
  ```check
  Then every runtime role must be a real script, with destructive resets kept apart
  ```

### Framework first  `[feature: framework-first]`

- `framework-first/framework-not-rewritten` [mdex · ask] Does the application hold only its design, its Entity Classes, its seed,
  its tests and pages of its own where a profile page can't serve: no server, router, data access, SQL, login or
  authorization code, and no replaced starter file?

### Entity Classes, only for what the design can't say  `[feature: mdex-entity-classes]`

- `mdex-entity-classes/entity-class-scope` [mdex · ask] Does each Entity Class hold only code rules' methods, custom operations and
  hooks, each named in the design, changing records only through `ctx.tx.run`?

### The framework's pages  `[feature: mdex-pages]`

- `mdex-pages/pages-built` [mdex · check] Did the last `mde:build` (the pages, for production) pass?
  ```check
  Then the last `mde:build` must have passed
  ```
- `mdex-pages/pages-by-framework` [mdex · ask] Are the pages the framework's, with a page of the application's own only where a
  profile page can't serve, written as page JSON, each passing the page check, every call through `api.ts`?

### A prepared environment  `[feature: mdex-prepared]`

- `mdex-prepared/prepared` [mdex · ask] Did `mde prepare` pass after the design's last change to persistence, logins or roles
  (`evidence/prepare/prepare.json`), with no environment work by the agent besides?

### Tests through the API, against the running application  `[feature: mdex-tests]`

- `mdex-tests/use-cases-proven` [mdex · check] Is every use case, and every operation it invokes, proven by a test tagged with the use case or the `entity.op`, and every business rule by one tagged `@rule:<id>` (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```

- `mdex-tests/tests-passed` [mdex · check] Did the last `mde:test` pass?
  ```check
  Then the last `mde:test` must have passed
  ```
- `mdex-tests/rules-and-roles-tested` [mdex · ask] Is each business rule proven accepted and refused, and each operation allowed
  and refused per role, through the API?
