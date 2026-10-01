---
type: concept-type
title: Evidence Package
description: The reviewer's entry page to all evidence for one commit.
icon: 🗂️
extends: evidence
---

# Evidence Package

The entry page a reviewer opens first: `evidence/README.md`. It states the commit and scope the evidence covers, gives a one-line status for each kind of evidence, and lists the open [Findings](finding.md). It links to everything else rather than repeating it.

## Content

- Commit, date, and what the package covers.
- A status line per section: test reports, test coverage, code coverage, documentation, architecture review. Each says passed, failed, stale, or missing.
- Open findings and their dispositions.
- Which parts were generated and which were written.

## Maintain

Produced by `mde verify` each time it runs; it replaces the previous package rather than accumulating. Releases keep their package through the Git tag. A release needs a complete, current package with every finding resolved or explicitly accepted by the user.
