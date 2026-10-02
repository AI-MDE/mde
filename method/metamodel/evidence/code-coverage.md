---
type: concept-type
title: Code Coverage
description: For each required operation, whether each layer is implemented and how much of it the tests executed.
icon: 📊
---

# Code Coverage

Whether the application is built, and how much of what is built the tests actually ran: `evidence/coverage/code.md`, with the coverage tool's detailed report beside it. Coverage percentages come from real instrumentation of the source, never estimates. The [Evidence Package](evidence-package.md) summarizes it in one row and links here.

## The matrix

One row per required operation, taken from the Specs (each entity operation, and each use case's invoked operations), so an operation that was never built still appears. One column per layer of the selected Architecture (for example UI, API, Service, Repository, DB).

| Operation | UI | API | Service | Repository | DB |
|---|---|---|---|---|---|
| Leave Request · Approve | ✅ 92% | ✅ 100% | ⚠️ 61% | ✅ 88% | ✅ migration |
| Employee · Deactivate | ❌ not implemented | 🔴 0% | ✅ 80% | ✅ 90% | ✅ |
| Skill · Remove | — | 🔴 0% | 🔴 0% | 🔴 0% | ✅ |

Each cell is one of:

| Cell | Meaning |
|---|---|
| ❌ Not implemented | The operation needs this layer and its code does not exist: a build gap. |
| 🔴 Not tested | Implemented, but no instrumented test run executed it (0%). |
| ⚠️ Partly tested | Implemented and partly executed, below the threshold (80% when the project sets none). |
| ✅ Tested | Implemented and executed at or above the threshold. |
| — Not applicable | The operation does not need this layer. |

An implemented cell links to the code that realizes it. A DB cell is implemented when the schema has the operation's table and columns (see [Data Model](../design/data-model.md)).

## Also in the page

- Line and branch coverage overall, and per file or area.
- The threshold, when the project set one, and whether it was met.
- Which test runs were instrumented. A run against a separate, uninstrumented server process does not count, so its code shows as not tested; instrument integration and UI runs too where the stack allows.
- What was excluded from measurement, and why.

## Evidence Package row

Overall line coverage, then the counts: layers not implemented, cells not tested, cells partly tested. For example: "30.9% lines · 1 layer not implemented · 5 cells not tested · 3 partly tested".

## Rules

- Rows come from the Specs, columns from the Architecture; never only from the code that happens to exist.
- A not-implemented cell is a [Finding](../work/finding.md) against the requirement; a not-tested or partly-tested cell is a Finding against the tests.
- Code coverage measures what was built and executed, not whether it is correct; [Test Coverage](test-coverage.md) answers whether the requirements are proven.
- Excluded and unmeasured files are listed, so a high number cannot hide unmeasured areas.
