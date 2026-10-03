---
type: target
id: evidence
title: Evidence
applies_when:
  - the selected Strategy calls for verification or an Evidence Package for the current Goal
  - the work produces test reports, coverage, or the architecture review
  - the work prepares a release
---

# Evidence

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What good evidence looks like, and how to check it: proof of what the application is, which a reviewer reads instead of the code. Its shape is defined by the [Evidence](../../metamodel/evidence/README.md) concepts.

It governs: [Evidence Package](../../metamodel/evidence/evidence-package.md), [Test Report](../../metamodel/evidence/test-report.md), [Test Coverage](../../metamodel/evidence/test-coverage.md), [Code Coverage](../../metamodel/evidence/code-coverage.md), and [Architecture Review](../../metamodel/evidence/architecture-review.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Evidence Package | `evidence/README.md` | when the active Strategy requires it |
| Test reports, logs, screenshots | `evidence/tests/` | per test suite run |
| Test coverage | `evidence/coverage/tests.md` | when behavioral tests exist |
| Code coverage | `evidence/coverage/code.md`, with the tool's report | when coverage is measured |
| Architecture review | `evidence/architecture/review.md` | when architecture conformance is reviewed |

## Composed behavior

### Implementation coverage matrix  `[feature: code-coverage-matrix]`

- Matrix rows come from the Specs and columns from the Architecture, never only from the code that happens to exist.
- Percentages come from real instrumentation, never estimates. Say which runs were instrumented: a run against a separate, uninstrumented server process does not count, so its code shows as not tested. Instrument integration and UI runs too where the stack allows.
- A not-implemented cell is a [Finding](../../metamodel/work/finding.md) against the requirement; a not-tested or partly-tested cell is a Finding against the tests.
- List excluded and unmeasured files, so a high number cannot hide unmeasured areas.
- Code coverage measures what was built and executed, not whether it is correct; test coverage answers whether the requirements are proven.

### Architecture review  `[feature: evidence-architecture-review]`

- A decision marked "not checked" is shown as such, never as conforming.
- Each violation is also recorded as a Finding.

### Evidence attachment  `[feature: evidence-attachment]`

- When invoked, `mde verify` writes the executable checks and details it supports. The Strategy determines whether an Evidence Package is required; do not claim it proves Target Checks the tool did not assess.
- A check that did not run is missing, not passed; a failed or missing check is never presented as passed. Leave out a row that does not apply (no UI, no deployment) rather than showing it as missing.
- Details are tool output (test runner reports, logs, screenshots, coverage reports) or tables derived from it. Do not add files the page does not link to.
- When the verified scope changes, an existing verdict no longer covers it. The page identifies the Goal and revision or working-tree state it assessed; only this page carries provenance.
- A release under the Controlled Strategy needs a current page showing every applicable check passed or waived, with blocking findings fixed or explicitly accepted by the user.

### Test coverage  `[feature: evidence-test-coverage]`

- Rows come from the Specs, not from the tests that happen to exist: each use case and its significant alternate paths, each business rule with its violating and boundary cases, each entity operation including prohibited ones, each page's required operations.
- A requirement with no scenario is a visible gap, not an omission. A row counts as covered only when a scenario naming it passed in the current report.
- Totals state covered, failing, and uncovered requirements separately.

### Use-case execution evidence and report  `[feature: use-case-execution-report]`

- A scenario that did not run is shown as not run, never as passed; a skipped scenario says why.
- Every scenario names the spec ids it proves (use case, business rule, operation, page), so test coverage can be derived from the reports.
- A suite that drives the running application keeps the application's own log for the run, so the report shows the server-side path executed, not only the test runner's view.

## Validation checks

See `targets/verification/evidence.md` — the checks for this target compile there, not here.
