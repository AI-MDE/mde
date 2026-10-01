---
type: feature
id: use-case-execution-report
title: Use-case execution evidence and report
origin: mde
impacts:
  - testing
default: n/a
---

# Use-case execution evidence and report

## Purpose

Present expected and observed behavior with traceable execution evidence for review.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

Retain scenario identity, related use case/obligation, execution layer, inputs, expected/actual results, assertions, outcomes and evidence references. Summarize pass, fail and not-executed separately. Use the selected runner’s machine and human reports or a designed aggregation; no unimplemented MDE generator or fixed run.jsonl schema is assumed. Report failed runs as well as successful ones.

## Checks

- Does the report come from real current execution rather than hand-written pass claims?
- Can reviewers compare expected and actual behavior and follow evidence?
- Are missing/failed scenarios visible and coverage based on required obligations?
