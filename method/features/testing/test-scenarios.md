---
type: feature
kind: build
id: test-scenarios
title: Test scenarios
origin: mde
impacts:
  - testing
default: n/a
---

# Test scenarios

## Purpose

Provide concrete, repeatable proofs for scoped required behavior and failure cases.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

- Scenarios come from the requirements and the design, never from the code, and are written before it, with each capability's design ([Capabilities](../../strategy/stages/capabilities.md)): each use case's flow, alternatives and outcomes; each business rule where it holds and where it is refused (asserting the rule's id, [API](../api/business-rule-responses.md)), at its boundaries; the refusals the Specs name (by role, a stale version, an invalid state). Fixtures reset fictional data repeatably.
- **Each business rule is also unit-tested on the domain type or rule unit that holds it**, at its boundaries, without the database ([rules on the domain](../server/engineering-for-reuse.md)).

## Verify

- `api-requirements-tested` [testing · check] Is every requirement the API realizes proven through the API by passing scenarios, none failing, missed, or left untested (`mde verify`, API tested row)?
  ```check
  Then every requirement the API realizes must be tested
  ```
- `rules-unit-tested` [testing · ask] Is every business rule unit-tested on the domain type or rule unit that holds it, at its boundaries (just inside and just outside), without the database?

## Audit

- Do all required behavioral obligations have readable, traced scenarios with executed evidence, and are rule cases discriminating (asserting the rule id), not generic?
