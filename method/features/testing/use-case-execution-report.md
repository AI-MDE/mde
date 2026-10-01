---
type: feature
id: use-case-execution-report
title: Use-case execution evidence and report
origin: mde
impacts:
  - testing
default: n/a
---

# Use-case execution evidence and report

## Purpose

Record **what actually happened** when a use case ran, in a structured form coverage can be computed
from — and merge it with the specification into **one consolidated HTML report per use case**: the
principal business-review and verification output.

A pass/fail count answers "did the suite go green". It does not answer the question a business
reader actually has — *did this use case behave as specified, on real data, and how do I see it?*
That requires expected and actual side by side, per scenario, in one place.

## Impact on testing

### The artifact structure is preserved end to end

One concept, one file, at every stage — never merged, never split:

```text
specs/requirements/**/use-cases/<uc>.md          ONE use case         (authored, evolving)
tests/scenarios/<uc>/<scenario>.yaml         ONE scenario each    (authored)
tests/use-cases/<layer>/<uc>.feature         ONE feature per uc   (generated)
reports/evidence/tests-<layer>/run.jsonl     execution evidence   (generated, structured)
reports/use-cases/<uc>.html                  ONE report per uc    (generated, consolidated)
```

Evidence and reports are **generated output**, kept apart from the authored artifacts and from each
other: evidence is the machine record coverage reads; the HTML is the human view built from it.

### Structured execution evidence

Each executed scenario appends **one record** per layer to
`reports/evidence/tests-<layer>/run.jsonl`, written by the step adapter — not by the scenario, which
must not be able to forget to record itself:

| field | why it is recorded |
|---|---|
| `scenario` | the source YAML's id — the join back to the authored artifact |
| `useCase` | which use case ran |
| `layer` | `api` / `ui` / `service-rule` — a condition proven at one layer is not proven at another |
| `proves` | the condition **ids** this run was meant to discharge |
| `path` | the step ids **actually traversed** — compared against `expect.path` |
| `choices` | the control taken at each choice point (which alternative the actor selected) |
| `operations` | the operations actually invoked — the real denominator for operation coverage |
| `rulesFired` | rule concept-ids observed on rejections — the evidence `ruleEvidence` reads |
| `outcome` | the outcome **actually** reached, against the expected one |
| `assertions` | each `expect.assert` expression with its actual result |
| `apiStatus` | the status actually returned |
| `correlationId` | `<TestID>+<RunId>` — ties this record to the app's own request logs |
| `evidence` | paths to screenshots, request/response captures, and logs for this scenario |

**Absent evidence is `not executed` — never `passed`.** A scenario with no record did not run, and
must be reported that way. Coverage counts a condition proven only when a record shows its
scenario ran **and** its assertions held.

### One consolidated HTML report per use case

`reports/use-cases/<uc>.html` merges the specification and the run into a single page:

- the **use case** — its goal, actors, steps, and conditions (with ids), from the DSL;
- each **scenario** — its fixtures, input, entered values, and the choice taken;
- **expected vs actual**, side by side: outcome, assertions, API status, path traversed;
- **pass / fail / not executed** per scenario and per condition;
- **screenshots** (UI) and **request/response captures** (API), linked inline at the step they belong to;
- **coverage** for this use case: which conditions are proven, at which layers, and which are not.

This is the **principal business-review output**: the artifact a reviewer opens to decide whether a
use case is correct. Suite-level reports remain for engineers.

## The generator is METHOD CODE

the contract catalog maintenance procedure builds the report from three inputs — the use-case
DSL, the scenario YAML, and `run.jsonl`. An app never hand-writes a report.

**A scenario absent from `run.jsonl` is rendered `not executed`**, counted separately from passes
and failures, and its conditions are shown as NOT proven. Coverage in the report is computed from
records whose status actually passed — never from the scenario inventory.

**The report must be generated even when the suite fails.** Wire the report step so it runs after
the suites regardless of their exit status (and let the suite's own exit code decide the build).

## Rationale

**Why evidence and report stay separate files.** Mixing the machine record with the human view is
how a hand-edited "report" ends up being the only record of a run that never happened. A
hand-written report is indistinguishable from a run that never happened — that is the defect this
feature exists to close.

**Why silence must never read as success.** Treating an absent record as a pass is how a suite
that never executed reports green; it is the failure mode the whole condition model exists to
prevent. This is the single most important rule in this feature.

**Why expected-versus-actual, not just the outcome.** A report showing only the outcome hides
*how* a run differed from its specification — the actual value, the branch taken instead, the
assertion that failed. Suite-level reports cannot serve the business-review purpose because they
are organised by test file rather than by business behaviour.

**Why the report is generated on failure too.** A report produced only on green is worthless
precisely when it matters: the failing run is the one a reviewer needs to read.

## Audit

Judge whether the evidence supports the coverage claimed from it.

- Does every scenario in `tests/scenarios/` have a record for **every layer** its conditions
  declare? Scenarios with no record must appear as **not executed**, never absent.
- Does the record carry the **actual** path, choices, operations, and outcome — or only a
  pass/fail? A record that restates the expectation proves nothing about the run.
- Does the HTML report show **expected vs actual**, or only a green tick?

Report the evidence as **sufficient** (every scenario accounted for, actuals recorded, gaps visible
as not-executed) or **insufficient** (missing records, expectation-only records, or silence
presented as success).

## Checks

- Does each executed scenario append a **structured record** carrying scenario, use case, layer,
  proven condition ids, actual path, choices, invoked operations, rules fired, actual outcome,
  assertion results, API status, correlation id, and evidence paths?
  · evidence: `reports/evidence/tests-{api,ui,service-rule}/run.jsonl`
  · when: requires-environment
- Is a scenario with **no execution record** reported as **not executed** rather than passed or
  silently omitted — and is condition coverage computed only from records showing an actual run?
  · evidence: scenario inventory vs. run records; the coverage computation's inputs
  · when: static + requires-environment
- Is there **one consolidated HTML report per use case** at `reports/use-cases/<uc>.html` merging
  the use-case definition, each scenario's inputs, expected vs actual results, execution path,
  pass/fail/not-executed status, screenshots, API evidence, and coverage?
  · evidence: `reports/use-cases/*.html` vs. the use-case inventory
  · when: requires-environment
- Does the report show **expected versus actual values** explicitly, rather than a pass/fail mark
  that hides how the run differed from the specification?
  · evidence: the report's per-scenario comparison
  · when: static + AI review

Verification predicate (specification for a future collector; not executable):

```text
# A work that produced generated use-case features must also produce the structured evidence the
# coverage gates read. Without it, conditionCoverage/ruleEvidence are computed from nothing —
# and "no record" must never be allowed to read as "passed".
WHEN  $scope.trace MATCHES "tests/use-cases/.*\.feature$"
THEN  $scope.trace MATCHES "reports/evidence/tests-(api|ui|service-rule)/run\.jsonl"
  ELSE "generated use-case features exist but no structured run evidence (reports/evidence/tests-<layer>/run.jsonl) was produced — condition and rule coverage would be computed from nothing, and a scenario that never ran would be indistinguishable from one that passed; the step adapter must append a record per scenario per layer"
```

Verification predicate (specification for a future collector; not executable):

```text
# useCaseReport (app.useCaseReport): one consolidated HTML report per use case — the principal
# business-review output. A use case with scenarios but no report leaves the reviewer reading
# raw JSON or a suite-level page organised by test file rather than by behaviour.
WHEN  $app.useCaseReport.inScope IS "true"
THEN  $app.useCaseReport.complete IS "true"
  ELSE "use cases have no consolidated execution report — ${$app.useCaseReport.missingCount} missing: ${$app.useCaseReport.missing}. Generate reports/use-cases/<uc>.html merging the use-case definition, each scenario's inputs, expected vs actual results, path, status, screenshots, API evidence and coverage."
```

Verification predicate (specification for a future collector; not executable):

```text
# A report that exists but says every scenario is "not executed" is not evidence; it is the
# generator honestly reporting missing run.jsonl records. Treat that as a harness/run defect.
WHEN  $app.useCaseHarness.inScope IS "true"
THEN  $app.useCaseHarness.evidencePresent IS "true"
  ELSE "generated use-case features exist but run evidence is missing for layer(s): ${$app.useCaseHarness.missingEvidenceLayers}. Run the use-case Cucumber profiles so reports/evidence/tests-<layer>/run.jsonl is produced."
```

Verification predicate (specification for a future collector; not executable):

```text
# An empty run.jsonl is the same defect one step later: the file was created, nothing wrote to it.
WHEN  $app.useCaseHarness.inScope IS "true"
THEN  $app.useCaseHarness.evidenceNonEmpty IS "true"
  ELSE "generated use-case run evidence exists but is empty for layer(s): ${$app.useCaseHarness.emptyEvidenceLayers}. Empty run.jsonl means scenarios did not execute; fix the harness and rerun mde:test."
```

Verification predicate (specification for a future collector; not executable):

```text
# Absent evidence is `not executed`, never a pass. Fix the run, not the reporting of it.
WHEN  $app.useCaseHarness.inScope IS "true"
THEN  $app.useCaseHarness.reportsExecuted IS "true"
  ELSE "use-case execution report(s) still show not executed scenarios: ${$app.useCaseHarness.notExecutedReports}. Regenerate reports only after real run.jsonl records exist; silence is not success."
```
