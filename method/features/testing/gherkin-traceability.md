---
type: feature
id: gherkin-traceability
title: Behavior scenario traceability
origin: mde
impacts:
  - testing
default: n/a
---

# Behavior scenario traceability

## Purpose

Express required behavioral verification as readable scenarios with a trace to the obligation being proven.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

Use Gherkin/Cucumber where selected by Strategy; use the explicitly adopted equivalent otherwise. Trace scenarios to use cases, rules, operations and acceptance outcomes through semantic names/paths. Show concrete inputs and expected effects. A condition inventory can decompose use cases, but its absence must not erase rule or operation obligations.

A business rule needs both satisfying and violating cases where applicable, including boundary behavior and a rejection identifying the relevant rule through the adopted API contract. Tests may exercise rules through use cases or a dedicated rule suite; do not require duplicate scenarios. Execute the scenarios against the relevant real layer and retain observed results. Scenario presence alone does not count as passed.

## Checks

- Do all required behavioral obligations have applicable scenarios and executed evidence?
- Do scenarios expose useful data and concrete observable outcomes?
- Are successful and rejected rule cases discriminating, rather than generic status assertions?
- Are unexecuted scenarios and missing obligations visible?
