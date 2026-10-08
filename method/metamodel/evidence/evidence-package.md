---
type: concept-type
title: Evidence Package
description: The one page a reviewer reads to judge the application: what was checked, the result, and where the details are.
icon: 🗂️
---

# Evidence Package

`evidence/README.md`: the page a reviewer reads instead of the code. It says what was checked, the result of each item, what each item proves, and what is still open, and links to the details. Everything else in `evidence/` is the detail it links to. `mde verify` writes it whole on every run, never in part, together with `evidence/package.json`, the same package as data, which the Workbench shows as the Evidence dashboard.

## Content

1. **Verdict** — one line: passed, partial, or failed, and whether it is release-ready.
2. **Provenance** — one line: when it was produced, at which commit (and whether there were uncommitted changes), and by what (`mde verify`, or the agent for a run `mde verify` cannot do yet). Only this page carries provenance; the details it links to do not.
3. **Items, by group** — each with its status, its result in a few words, what it proves in one plain sentence, and a link to its report:

   | Group | Items, and the report each links to |
   |---|---|
   | Build and tests | Build: the parts it built (from `tests/raw/build.json`) and its log; Tests, the `mde:test` run: the tests each suite ran, passed and failed (from `tests/raw/<suite>.json`), with `tests/mde-test.md` and its log; each suite's [Test Report](test-report.md) (`tests/api.md`, `tests/e2e.md`) |
   | Built and tested | [Coverage](coverage.md): API built, API tested, Backend exercised (`coverage/api.md`); with a user interface, Page set (the pages the application should have, recorded in `specs/design/page-set.md`); Pages built (a page whose code reaches the MDE runtime is not built on the real API, whatever the inventory says), Specs on pages, Pages tested, Operations tested through pages, Frontend exercised (`coverage/pages.md`); with a user interface, Screenshots: the browser scenarios that left a screenshot of each step (`tests/screenshots/`) |
   | Conformance | with a user interface, Server source: `.env`'s `SERVER_SOURCE`, and whether the frontend's code calls the MDE runtime (with the application's own backend it must be `api`, with no such call); and the checks of `mde verify`, each with its report in `checks/`: Design (the capability designs use only catalog terms), Design terms (each described, implemented once, verified by scenarios), Scenarios (every use case and guard rule proven, in the test vocabulary), Use cases (more than one operation each; authorization derived from them), Schema (entities and their storage agree, in the Specs and in the migrated database, as passing scenarios check it), Reuse (no repeated code), Documentation (the guides in the App area's `docs/` folder, [Documentation](../documentation.md)), Diagrams (the diagrams the Method requires of these Specs, delivered, and those rendered from DOT current) |
   | Audit | what a second agent judged: the [Architecture Audit](architecture-audit.md) (`audit/architecture.md`), counted by the decisions it covers; and each [Audit Report](audit-report.md) (`audit/<target>.md`), counted from its summary line |

   Each item states its **count**: what is wanted, what there is, and the share, as *Have of Want unit (p%)*: "146 of 146 requirements (100%)", "12 of 30 diagrams (40%)", "0 of 31 decisions audited (0%)", "11 of 12 concerns genuine (92%)", "0 of 3 guides (0%)", and for code exercised "2% of its lines (want 80%)". What is wanted comes from the Specs and the Method, never from what the application happens to have: the requirements of the Specs; the Specs' entities, operations and use cases on the pages the application reports; the diagrams the Method requires; each architecture decision (each leaf section of `specs/architecture/`); the guides that apply (a user guide when there is a user interface, an admin guide when there are roles, an operations guide when the architecture states a deployment). The report the item links lists the details, so the application agent can close each gap.

   Status is one of passed, partial, failed, present (exists, but not judged by a tool), skipped, or missing. A failed check names its first problem.

   **The verdict counts every item.** It is **Failed** when a check or an item failed; **Partial** when any item is partial or missing, a check is incomplete, or a blocking finding is open; **Passed** only when nothing is short of what is wanted. Some shortfalls are failures, not shortfalls: with a user interface, no page inventory, or no page or page operation tested in the browser, or no browser scenario with screenshots; with a database, no entity's storage checked against it. The summary names each failed item and each one short of what is wanted.
4. **Open findings** — the open [Findings](../work/finding.md), blocking first, each linked to its entry in `work/current/findings.md`, and a line naming the resolved ones awaiting the user's acceptance.

## As data

**Written whole, fingerprinted.** `mde verify` writes this page and `package.json` together, never in part, and stamps `package.json` with the tools' version (`toolsVersion`, also in the page's `produced-by`) and a `fingerprint` of both. Never edit them by hand: run `mde verify` again. The Workbench's Evidence dashboard warns when the page was changed after the run wrote it, or carries no fingerprint.

`evidence/package.json` holds the same content: `verdict`, `summary`, `producedAt`, `commit`, `dirty`, the `groups` with their `items` (`id`, `title`, `proves`, `status`, `detail`, `report`, `log`, paths relative to the project), and the `findings`. Tools read it; people read the README or the Workbench's dashboard.

Its rules and checks are in the [evidence](../../targets/app/evidence.md) Target.
