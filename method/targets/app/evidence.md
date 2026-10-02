---
type: target
id: evidence
title: Evidence
---

# Evidence

What good evidence looks like, and how to check it: proof of what the application is, which a reviewer reads instead of the code. Its shape is defined by the [Evidence](../../metamodel/evidence/README.md) concepts.

## Applies when

- the work changes the application, so its evidence must be produced again (`mde verify`);
- the work produces test reports, coverage, or the architecture review;
- the work prepares a release.

## Governs

[Evidence Package](../../metamodel/evidence/evidence-package.md), [Test Report](../../metamodel/evidence/test-report.md), [Test Coverage](../../metamodel/evidence/test-coverage.md), [Code Coverage](../../metamodel/evidence/code-coverage.md), and [Architecture Review](../../metamodel/evidence/architecture-review.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Evidence Package | `evidence/README.md` | after every change to the application |
| Test reports, logs, screenshots | `evidence/tests/` | per test suite run |
| Test coverage | `evidence/coverage/tests.md` | when behavioral tests exist |
| Code coverage | `evidence/coverage/code.md`, with the tool's report | when coverage is measured |
| Architecture review | `evidence/architecture/review.md` | when architecture conformance is reviewed |

## Rules

### The Evidence Package

- `mde verify` writes the page and the details it generates each time it runs, replacing the previous ones; releases keep the page through the Git tag.
- A check that did not run is missing, not passed; a failed or missing check is never presented as passed. Leave out a row that does not apply (no UI, no deployment) rather than showing it as missing.
- Details are tool output (test runner reports, logs, screenshots, coverage reports) or tables derived from it. Do not add files the page does not link to.
- When the code changes, the page is out of date until it is produced again; its provenance line shows which commit it describes. Only this page carries provenance.
- A release needs a current page with no blocking finding open, unless the user explicitly accepted it.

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

- Is `evidence/README.md` current for the commit under review, with every applicable check present and no failed or missing check shown as passed?
- Does `evidence/` hold only the page and the details it links to?
- Does every test report show not-run and skipped scenarios as such, and does every scenario name the spec ids it proves?
- Does test coverage list every requirement in scope, with uncovered ones visible and covered ones backed by a passing scenario?
- Is code coverage instrumented for real, with the instrumented runs named, the matrix rows from the Specs, and exclusions listed?
- Does the architecture review show unchecked decisions as unchecked, with each violation also a Finding?
