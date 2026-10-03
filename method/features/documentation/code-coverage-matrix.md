---
type: feature
id: code-coverage-matrix
title: Implementation coverage matrix
origin: mde
impacts:
  - evidence
default: n/a
---

# Implementation coverage matrix

## Purpose

Show which required operations are realized at applicable application surfaces, separately from execution/test coverage.

## Applicability

Applies to documentation and evidence relevant to the requested scope. Durable application meaning belongs in Specs; execution findings and evidence belong in Work or configured reports.

## Checks

- Is code coverage instrumented for real, with the instrumented runs named, the matrix rows from the Specs, and exclusions listed?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on documentation

Derive rows from required operations in Specs and columns from the selected Architecture. Mark each applicable cell implemented, missing, excluded or not applicable with references. Not every operation requires UI, API, Service, Repository and DB cells. Selected tracing mechanisms support discovery; markers alone do not prove execution.

### Earlier checks

- Are rows derived from Specs rather than only implemented code?
- Are required surfaces based on the actual Architecture?
- Are missing and not-applicable cells distinguished, with evidence references?

## Impact on evidence

- Matrix rows come from the Specs and columns from the Architecture, never only from the code that happens to exist.
- Percentages come from real instrumentation, never estimates. Say which runs were instrumented: a run against a separate, uninstrumented server process does not count, so its code shows as not tested. Instrument integration and UI runs too where the stack allows.
- A not-implemented cell is a [Finding](../../metamodel/work/finding.md) against the requirement; a not-tested or partly-tested cell is a Finding against the tests.
- List excluded and unmeasured files, so a high number cannot hide unmeasured areas.
- Code coverage measures what was built and executed, not whether it is correct; test coverage answers whether the requirements are proven.
