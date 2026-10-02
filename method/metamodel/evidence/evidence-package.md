---
type: concept-type
title: Evidence Package
description: The one page a reviewer reads to judge the application: what was checked, the result, and where the details are.
icon: 🗂️
---

# Evidence Package

`evidence/README.md`: the page a reviewer reads instead of the code. It says what was checked, the result of each check, and what is still open, and links to the details. Everything else in `evidence/` is the detail it links to.

## Content

1. **Verdict** — one line: passed, partial, or failed, and whether it is release-ready.
2. **Provenance** — one line: when it was produced, at which commit (and whether there were uncommitted changes), and by what (`mde verify`, or the agent for a run `mde verify` cannot do yet). Only this page carries provenance; the details it links to do not.
3. **Status table** — one row per check, each with a status, the result in a few words, and links to its details:

   | Check | Details it links to |
   |---|---|
   | Build | the build log (`evidence/tests/logs/`) |
   | Unit, behavioral, and UI tests | each suite's [Test Report](test-report.md), its logs, and UI screenshots (`evidence/tests/`) |
   | Test coverage | [Test Coverage](test-coverage.md): which requirements are proven by a passing test (`evidence/coverage/tests.md`) |
   | Code coverage | [Code Coverage](code-coverage.md): for each required operation, which layers are implemented and how much of each the tests executed, plus line and branch coverage (`evidence/coverage/code.md`, with the tool's report) |
   | Architecture review | [Architecture Review](architecture-review.md) (`evidence/architecture/review.md`) |
   | Documentation | the guides in the App area's `docs/` folder ([Documentation](../documentation.md)) |

   Status is one of passed, partial, failed, present (exists, but not judged by a tool), or missing. Leave out a row that does not apply (no UI, no deployment), rather than showing it as missing.
4. **Open findings** — the open [Findings](../work/finding.md), blocking first, each linked to its entry in `work/current/findings.md`, and a line naming the resolved ones awaiting the user's acceptance.

## Rules

- A check that did not run is missing, not passed. A failed or missing check is never presented as passed.
- Details are tool output (test runner reports, logs, screenshots, coverage reports) or tables derived from it. Do not add files the table does not link to.
- When the code changes, the page is out of date until it is produced again; its provenance line shows which commit it describes.
- A release needs a current page with no blocking finding open, unless the user explicitly accepted it.

## Maintain

`mde verify` writes this page and the details it generates each time it runs, replacing the previous ones. Releases keep the page through the Git tag.
