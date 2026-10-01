---
type: concept-type
title: Evidence
description: Proof of what the application is at a given commit, with where it came from.
icon: 🔎
---

# Evidence

Evidence is proof of the application's state at one commit, kept in the application's top-level `evidence/` folder so a reviewer can judge the result without reading the code. It is the base for every evidence kind in this area.

## Provenance

Every evidence document declares in its frontmatter:

- `commit` — the commit of the code it describes.
- `produced-by` — `mde verify` (or another named tool) when generated, `agent` when written by the AI, or a person's name.
- `produced-at` — when it was produced.

Generated evidence comes from an actual run and is never edited by hand. Written evidence (a guide, a review narrative) says so, so a reviewer knows what to scrutinize. A document that mixes both marks which sections are which.

## Freshness

Evidence describes the commit it names. When the code it covers has changed since, it is stale and does not count until it is produced again. Missing evidence is never presented as passed.

## Kinds

- [Evidence Package](evidence-package.md)
- [Test Report](test-report.md)
- [Test Coverage](test-coverage.md)
- [Code Coverage](code-coverage.md)
- [Documentation](documentation.md)
- [Architecture Review](architecture-review.md)
- [Finding](finding.md)
