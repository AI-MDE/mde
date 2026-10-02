---
type: concept-type
title: Test Coverage
description: Which requirements are proven by tests, and which are not.
icon: 🧾
---

# Test Coverage

Requirements coverage: for every requirement in scope, which test scenarios prove it and what the latest result was. `evidence/coverage/tests.md`. Generated from the Specs and the [Test Reports](test-report.md), not written.

This is coverage of behavior, not of code; see [Code Coverage](code-coverage.md) for that. The [Evidence Package](evidence-package.md) summarizes it in one row (covered, failing, and uncovered requirements) and links here.

## Content

One row per requirement, with rows derived from the Specs (not from the tests that happen to exist):

- each use case and its significant alternate paths;
- each business rule, with its violating and boundary cases;
- each entity operation, including prohibited ones;
- each page's required operations, where the application has a user interface.

For each row: the scenarios that cover it, the latest result, and a link to the report.

## Rules

- A requirement with no scenario is a visible gap, not an omission.
- A row counts as covered only when a scenario that names it passed in the current report.
- Totals state covered, failing, and uncovered requirements separately.
