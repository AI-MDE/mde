---
type: concept-type
title: Finding
description: A failure, gap, or violation found in the evidence, and what was decided about it.
icon: 🚩
extends: evidence
---

# Finding

A problem the evidence shows: a failed test, an uncovered requirement, a coverage shortfall, a stale or missing guide, or an architecture violation. Findings are kept together in `evidence/findings.md` (a collection form), one entry each.

## Entry

- What was found, and where (with a link to the evidence that shows it).
- Severity: blocking or not.
- Disposition: open, fixed (with the commit), or accepted. Only the user can accept a blocking finding, and the acceptance says why.

## Rules

- A finding stays open until it is fixed and the evidence shows it, or the user accepts it.
- A release needs every blocking finding fixed or explicitly accepted.
