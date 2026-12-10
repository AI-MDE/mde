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
  - **each business rule:** one change it accepts and one it refuses, the refusal's `rule` being the rule's id;
  - **each operation:** a role that may run it, and one that may not (`403`);
  - **each custom operation and code rule** an Entity Class holds.
- **Who is calling:** with `AUTH_MODE=none`, the `x-role` header; with logins, `POST /api/__mde/session { "role" }`
  gives a token to send as `Authorization: Bearer`.
- **A refusal** is `{ code, message, rule? }` with its status: `400`, `401`, `403`, `404`, `409`, `422`.
- **Never** change a test to make a run pass.

## Verify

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
