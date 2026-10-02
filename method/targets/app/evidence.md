---
type: target
id: evidence
title: Evidence
---

# Evidence

What good evidence looks like, and how to check it: proof of what the application is, which a reviewer reads instead of the code. Its shape is defined by the [Evidence](../../metamodel/evidence/README.md) concepts.

## Applies when

- the selected Strategy calls for verification or an Evidence Package for the current Goal;
- the work produces test reports, coverage, or the architecture review;
- the work prepares a release.

## Governs

[Evidence Package](../../metamodel/evidence/evidence-package.md), [Test Report](../../metamodel/evidence/test-report.md), [Test Coverage](../../metamodel/evidence/test-coverage.md), [Code Coverage](../../metamodel/evidence/code-coverage.md), and [Architecture Review](../../metamodel/evidence/architecture-review.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Evidence Package | `evidence/README.md` | when the active Strategy requires it |
| Test reports, logs, screenshots | `evidence/tests/` | per test suite run |
| Test coverage | `evidence/coverage/tests.md` | when behavioral tests exist |
| Code coverage | `evidence/coverage/code.md`, with the tool's report | when coverage is measured |
| Architecture review | `evidence/architecture/review.md` | when architecture conformance is reviewed |

## Rules

### The Evidence Package

- When invoked, `mde verify` writes the executable checks and details it supports. The Strategy determines whether an Evidence Package is required; do not claim it proves Target Checks the tool did not assess.
- A check that did not run is missing, not passed; a failed or missing check is never presented as passed. Leave out a row that does not apply (no UI, no deployment) rather than showing it as missing.
- Details are tool output (test runner reports, logs, screenshots, coverage reports) or tables derived from it. Do not add files the page does not link to.
- When the verified scope changes, an existing verdict no longer covers it. The page identifies the Goal and revision or working-tree state it assessed; only this page carries provenance.
- A release under the Controlled Strategy needs a current page showing every applicable check passed or waived, with blocking findings fixed or explicitly accepted by the user.

### Test reports

- A scenario that did not run is shown as not run, never as passed; a skipped scenario says why.
- Every scenario names the spec ids it proves (use case, business rule, operation, page), so test coverage can be derived from the reports.
- A suite that drives the running application keeps the application's own log for the run, so the report shows the server-side path executed, not only the test runner's view.

### Test coverage

- Rows come from the Specs, not from the tests that happen to exist: each use case and its significant alternate paths, each business rule with its violating and boundary cases, each entity operation including prohibited ones, each page's required operations.
- A requirement with no scenario is a visible gap, not an omission. A row counts as covered only when a scenario naming it passed in the current report.
- Totals state covered, failing, and uncovered requirements separately.

### Code coverage

- Matrix rows come from the Specs and columns from the Architecture, never only from the code that happens to exist.
- Percentages come from real instrumentation, never estimates. Say which runs were instrumented: a run against a separate, uninstrumented server process does not count, so its code shows as not tested. Instrument integration and UI runs too where the stack allows.
- A not-implemented cell is a [Finding](../../metamodel/work/finding.md) against the requirement; a not-tested or partly-tested cell is a Finding against the tests.
- List excluded and unmeasured files, so a high number cannot hide unmeasured areas.
- Code coverage measures what was built and executed, not whether it is correct; test coverage answers whether the requirements are proven.

### Architecture review

- A decision marked "not checked" is shown as such, never as conforming.
- Each violation is also recorded as a Finding.

## Checks

- If the Strategy requires Evidence, does `evidence/README.md` identify the Goal and assessed revision, with every selected check's status explicit and no failed, missing, or unexecuted check shown as passed?
- Does `evidence/` hold only the page and the details it links to?
- Does every test report show not-run and skipped scenarios as such, and does every scenario name the spec ids it proves?
- Does test coverage list every requirement in scope, with uncovered ones visible and covered ones backed by a passing scenario?
- Is code coverage instrumented for real, with the instrumented runs named, the matrix rows from the Specs, and exclusions listed?
- Does the architecture review show unchecked decisions as unchecked, with each violation also a Finding?
