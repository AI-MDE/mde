---
type: feature
id: coverage-threshold
title: Coverage threshold
origin: mde
impacts:
  - testing
default: n/a
---

# Coverage threshold

## Purpose

Every implementation work runs **all its test suites** with coverage and meets a line-coverage
floor — measured, never estimated or hand-written. Coverage is collected from **every** suite that
exercises code (unit **and** the Cucumber API/UI suites), not only the unit suite, so no layer is
silently unmeasured.

## Impact on testing

**Every suite that exercises code runs with coverage — not just the unit suite.** Running only
the unit suite instrumented leaves the route and UI layers unmeasured; that is a defect. Run each
suite with its stack's coverage tooling:

- **Unit suite** — the stack's unit runner with coverage (e.g. `vitest run --coverage`, `pytest
  --cov`, `dotnet test --collect`).
- **Cucumber API suite** — instrumented (e.g. `c8`/`nyc` wrapping the API server process the
  scenarios drive) so route/service/repository execution during E2E is measured.
- **Cucumber UI suite** — instrumented (e.g. V8/Playwright coverage of the web app) so UI code
  exercised by scenarios is measured.
- **Use-case scenario suites** (`tests/use-cases/<layer>/`, generated from `tests/scenarios/`) —
  instrumented **the same way as the hand-written suite at that layer**: the `api` layer wrapped
  in `c8`/`nyc` around the server process, the `ui` layer under the browser driver's coverage.
  These are the suites that drive the **conditions** — the test denominator.

**Coverage must measure REAL SOURCE FILES — a coverage file is not the same as coverage.** The
report's entries must be **actual source paths** (`src/server/.../EmployeeRecordsRoutes.ts`,
`src/web/src/pages/EmployeeDirectory.tsx`) with real per-file line percentages, never a synthetic
placeholder key (e.g. `api:cucumber-scenarios` reporting `100%` of itself) and never a hardcoded
constant. The API suite's report must contain real `src/server/**` files; the UI suite's must
contain real `src/web/**` files. Instrument the actual server process / web app the scenarios
drive — do not emit a hand-made summary.

**Declared coverage locations (a contract — fixed paths, not ad-hoc):**

| Suite | Coverage output |
|---|---|
| Unit | `reports/evidence/coverage/unit/coverage-summary.json` |
| Cucumber API | `reports/evidence/coverage/api/coverage-summary.json` |
| Cucumber UI | `reports/evidence/coverage/ui/coverage-summary.json` |
| Use-case scenarios (api) | `reports/evidence/coverage/use-cases-api/coverage-summary.json` |
| Use-case scenarios (ui) | `reports/evidence/coverage/use-cases-ui/coverage-summary.json` |
| Merged (all suites) | `reports/evidence/coverage/coverage-summary.json` |

Each suite writes its own subdirectory; a **merged** `reports/evidence/coverage/coverage-summary.json`
combines them and is what the floor is measured against — so the total reflects **all** layers,
not one suite. (A stack with a single suite may write only the merged file.)

**Minimum line coverage is the configured `minCoverage` floor (default 75%)** of the in-scope
code — set `featureSettings.coverage-threshold.minCoverage` in `specs/design/mde-policy.md` to
override for this application. **The floor is measured against the merged coverage** (all suites),
not the unit suite alone. Below the floor, stop and report the gap (uncovered code + reason)
rather than committing or faking. Record the reports in `work/current/verification.md` (overall + per-module + per
suite) and reference the artifacts in the manifest. The line floor is a floor, not the goal —
behavioral dimensions still must be covered.

## Rationale

**The uninstrumented-E2E trap.** The common shape: the unit suite runs with coverage and reports
a healthy number while the Cucumber API and UI suites run without instrumentation. An untested UI
then hides behind a high server number. For the use-case suites this is the trap in its most
expensive form — the code paths a use case actually exercises are exactly the ones that go
unmeasured, and the merged number is carried by unit tests of code no business behaviour reaches.

**What coverage cosplay looks like.** A per-suite report whose only entry is a synthetic
placeholder (`api:cucumber-scenarios`, `ui:cucumber-scenarios`) reporting `100%` of itself
satisfies both "a file exists" and "≥ floor" while measuring zero real code. A suspiciously
perfect **100%** on an E2E suite is the tell: real instrumentation of routes and UI almost never
reaches it. When investigating a suspect report, check the entry keys before the percentages.

## Audit

Judge whether the coverage number is **measured by real instrumentation**, or a **fabricated /
cosplay figure** that clears the floor while measuring nothing. A deterministic check reads
`total.lines.pct` and compares it to the floor — it *trusts the number in the file*; the audit's
job is to ask where that number came from.

Read the script that produced `reports/evidence/coverage/coverage-summary.json` (the npm `coverage`/`test`
script and any `write-coverage`/`report`-style generator it invokes). It is **fake** when the
percentage is **hardcoded** — a generator that literally writes `pct: 82` (or any constant) with no
coverage tool (`c8`/`nyc`/`vitest --coverage`/`pytest-cov`/V8) in the chain that ran the suite. It
is **cosplay** when the report exists but its file keys are **synthetic labels**
(`api:cucumber-scenarios`, a lone self-referential 100% row) instead of real `src/server/**` /
`src/web/**` files — including in the **merged** report, not only per-suite ones. A **100%** on an
E2E/Cucumber suite, or a merged report with one or two token `src/` keys and a round total, is the
tell. Corroborate against the witness the author does not control: does an instrumentation tool
actually appear in the executed command, and do the report's keys resolve to real source files on
disk?

Report coverage as **measured** (a real coverage tool instrumented the process the suite drove;
the report's keys are actual source files with genuine per-file percentages) or **fabricated**
(hand-written constant, or a report measuring nothing real). A coverage summary that exists and
passes the floor is **not** genuine coverage if no tool measured it.

## Checks

- Was **every** test suite that exercises code run with coverage — the unit suite **and** the
  Cucumber API/UI suites — with real reports captured at their declared paths
  (`reports/evidence/coverage/{unit,api,ui}/` + merged `reports/evidence/coverage/`), rather than only the unit
  suite instrumented while API/UI run uninstrumented?
  · evidence: per-suite coverage reports + the merged report referenced from `work/current/verification.md`
  · when: requires-environment
- Is in-scope line coverage of the **merged** report (all suites) ≥ the configured `minCoverage`
  floor (default 75%) — or stopped + reported, never faked (an untested UI must not hide behind a
  high unit number)?
  · evidence: merged `reports/evidence/coverage/coverage-summary.json` referenced from `work/current/verification.md`
  · when: requires-environment
- Does each per-suite coverage report measure **real source files** — the API report contains
  `src/server/**` entries, the UI report contains `src/web/**` entries, each with genuine per-file
  percentages — rather than a **synthetic placeholder** entry (`api:cucumber-scenarios`,
  `ui:cucumber-scenarios`, or any single self-referential 100% row) that reports coverage of
  nothing?
  · evidence: the api/ui `coverage-summary.json` file keys are real source paths, not synthetic
    labels; a lone 100% entry is coverage cosplay, not coverage
  · when: requires-environment

Verification predicate (specification for a future collector; not executable):

```text
# coverage.reportPresent = the merged coverage report (reports/evidence/coverage/coverage-summary.json) exists.
# coverage.meetsFloor = its total line-% ≥ the policy floor (mde-policy minCoverage, default 75).
# The floor is measured against the MERGED coverage (all suites), so a healthy unit number
# cannot mask an unmeasured API/UI layer. (Only runs when a report exists; the mandated-output
# gate owns the "no report at all" case.)
WHEN  $scope.coverage.reportPresent IS "true"
THEN  $scope.coverage.meetsFloor IS "true"
  ELSE "measured line coverage (merged, all suites) is below the configured minCoverage floor (see coverage.linePct vs minCoverage) — raise coverage or stop and report the gap; never fake it"
```

Verification predicate (specification for a future collector; not executable):

```text
# coverage.hasCosplay = true when any present per-suite report (reports/evidence/coverage/{unit,api,ui}/
# coverage-summary.json) has no real src/server/** or src/web/** entries — i.e. it measures
# nothing but a synthetic placeholder (api:cucumber-scenarios, ui:cucumber-scenarios, etc.).
# coverage.cosplaySuites names which suite(s) failed this way.
WHEN  $scope.coverage.hasCosplay IS "true"
THEN  $scope.coverage.hasCosplay IS "false"
  ELSE "per-suite coverage report(s) [${$scope.coverage.cosplaySuites}] contain no real src/server/** or src/web/** entries — this is coverage cosplay (a synthetic placeholder passing as coverage), not real instrumentation; wrap the actual server/UI process the suite drives"
```

Verification predicate (specification for a future collector; not executable):

```text
# The use-case scenario suites drive the CONDITIONS — the test denominator. If they ran
# uninstrumented, the code paths business behaviour actually reaches are the unmeasured ones,
# and the merged number is carried by unit tests of code no use case touches. So: if the app
# has generated use-case features, the run must produce coverage for them.
WHEN  $scope.trace MATCHES "tests/use-cases/.*\.feature$"
THEN  $scope.trace MATCHES "reports/evidence/coverage/use-cases-(api|ui)/coverage-summary\.json"
  ELSE "the use-case scenario suites ran without coverage instrumentation — the conditions are the test denominator, so their code paths must be measured; wrap the use-case suites the same way as the hand-written suite at that layer (c8/nyc for api, the browser driver's coverage for ui)"
```
