---
type: feature
kind: build
id: mdex-tests
title: Tests through the API, against the running application
origin: mde
impacts:
  - mdex
default: n/a
---

# Tests through the API, against the running application

## Purpose

What the application adds to the framework, its rules and who may do what, is proven by tests that call its API
while it runs. The framework's own behaviour is the framework's to test.

## Applicability

Applies to an application on the `mde-runtime` stack.

## Impact on mdex

- **Where:** `app/tests/*.test.ts`, run by `node --test` against the running application at `MDE_APP_URL`.
  `npm run verify` starts it, then runs them; `mde:test` (`mdex-app test`) runs them against it running, which is
  what `mde verify` calls: **start it first** (`npm start`), since `mde verify` starts nothing.
- **What to prove:**
  - **each use case:** its main flow walked through the API, as its roles would, in one test named with the use case's
    tag (`@<use-case>`) and each operation it performs (`@<entity>.<operation>`);
  - **each business rule:** one change it accepts and one it refuses, the refusal's `rule` being the rule's id, the test
    named with `@rule:<id>` (and `@refusal` for the refused one);
  - **each operation:** a role that may run it, and one that may not (`403`);
  - **each custom operation and code rule** an Entity Class holds.
- **Who is calling:** with `AUTH_MODE=none`, the `x-role` header; with logins, `POST /api/__mde/session { "role" }`
  gives a token to send as `Authorization: Bearer`.
- **A refusal** is `{ code, message, rule? }` with its status: `400`, `401`, `403`, `404`, `409`, `422`.
- **Tags in the test's name** are what `mde verify` counts: `test("@assign-employee-to-project @assignment.create …", …)`.
- **Never** change a test to make a run pass.

## Verify

- `use-cases-proven` [mdex · check] Is every use case, and every operation it invokes, proven by a test tagged with the use case or the `entity.op`, and every business rule by one tagged `@rule:<id>` (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```

- `tests-passed` [mdex · check] Did the last `mde:test` pass?
  ```check
  Then the last `mde:test` must have passed
  ```
- `rules-and-roles-tested` [mdex · ask] Is each business rule proven accepted and refused, and each operation allowed
  and refused per role, through the API?

## Audit

- Name each business rule and each operation with no test that accepts and refuses it, or that allows and refuses it
  per role.
- Does any test check only that a call answered, not what it did (the record read back, the refusal's rule)?
