---
type: feature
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

Derive scenarios from Requirements and Design. Record fixtures, actor/context, actions, expected outcome and relevant assertions using the selected scenario representation. Gherkin can be authored directly; an intermediate YAML model or generator is optional. Run against the required layer and reset controlled fictional test data repeatably.

## Checks

- Are normal, boundary and failure cases relevant to the obligations?
- Do fixtures satisfy intended starting conditions and isolate tests?
- Do assertions verify actual effects and distinguish rule failures?
- Are scenario-to-specification traces and execution results available?
