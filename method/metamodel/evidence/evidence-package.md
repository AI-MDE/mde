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
   | Schema | each entity's attributes against its Storage View, and the Storage View against the real database (`evidence/schema/report.md`, written by `mde verify`) |
   | UI | the page specs against the roles, pages, and entity operations they name, the UI catalog against the pages, every permitted operation against a page that offers it, and every offered operation against a test scenario tagged with it (`evidence/ui/report.md`, written by `mde verify`) |
   | Test coverage | [Test Coverage](test-coverage.md): which requirements are proven by a passing test (`evidence/coverage/tests.md`) |
   | Code coverage | [Code Coverage](code-coverage.md): for each required operation, which layers are implemented and how much of each the tests executed, plus line and branch coverage (`evidence/coverage/code.md`, with the tool's report) |
   | Architecture review | [Architecture Review](architecture-review.md) (`evidence/architecture/review.md`) |
   | Documentation | the guides in the App area's `docs/` folder ([Documentation](../documentation.md)) |

   Status is one of passed, partial, failed, present (exists, but not judged by a tool), or missing.
4. **Open findings** — the open [Findings](../work/finding.md), blocking first, each linked to its entry in `work/current/findings.md`, and a line naming the resolved ones awaiting the user's acceptance.

Its rules and checks are in the [evidence](../../targets/app/evidence.md) Target.
