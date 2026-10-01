---
type: feature
id: test-scenarios
title: Test scenarios
origin: mde
impacts:
  - testing
default: n/a
---

# Test scenarios

## Purpose

A **test scenario** is the executable proof of one or more use-case **conditions**. The condition
is the claim; the scenario supplies concrete data, makes the actor's choices, drives the use case,
and asserts what happened.

Scenarios are first-class artifacts, reusable by the tester, the simulator, the live runner, demos,
and animated walkthroughs — a single execution specification rather than a Gherkin file that only
one runner understands.

## Impact on testing

Produce one scenario file per scenario at
`tests/scenarios/<use-case-slug>/<scenario-id>.yaml`, validated against
`mde-meta-model/schemas/test-scenario.schema.json`.

They live under `tests/`, not `specs/` — a scenario is a **test artifact**, not part of the
specification. The specification states the obligation (the condition); the scenario discharges it.

### The claim, the proof, and the evidence

```text
condition   the claim      declared in the use-case DSL
   ↓  proves
scenario    the proof      tests/scenarios/**.yaml
   ↓  execution
evidence    what happened  reports/evidence/**
   ↓  aggregation
coverage    declared − observed
```

A scenario declares the conditions it **`proves`**, by their stable **`id`** — never by title.
That declaration is the join that makes condition coverage countable, and it runs in one
direction only: the use case has no knowledge of its scenarios, so adding a test never edits the
thing under test.

**The denominator is the declared conditions**, read from the use-case DSLs — never from the
scenarios.

### What a scenario must assert

An outcome alone is **not** proof. Every scenario therefore asserts:

- **`outcome`** — the outcome id the use case must reach;
- **`assert`** — the specific checks that discharge *this scenario's conditions*, as
  side-effect-free expressions over the final context (the same language as a postcondition);
- **`path`** *(where the route matters)* — the step ids it must pass through. Two scenarios can
  share an outcome and differ entirely in how they got there; asserting the path is what proves a
  particular route rather than merely an ending.

### One scenario is ONE executable path

A scenario may prove **several conditions** — but only those a **single run** discharges together.

It must **never** claim mutually exclusive results from one execution: an approval *and* its
rejection, a success *and* an unauthorized refusal, a return *and* a waiver.

**Each materially different path is its own scenario file, with its own real data.** The test for
"is this one scenario or several" is mechanical: if discharging the conditions would require
different `enter` values, a different `choose`, or a different `expect.outcome`, they are different
scenarios.

```text
approve-assignment/
  manager-approves-within-capacity.yaml     → outcome: approved
  manager-rejects-over-capacity.yaml        → outcome: rejected      (+ expect.rule)
  non-manager-is-refused.yaml               → outcome: unauthorized
```

A single `manager-decision-paths.yaml` proving all three is one execution wearing three hats.

### What each part of a scenario owns

The scenario carries the **real test data** — nothing is hidden in step code, and each field has
exactly one job:

| field | supplies |
|---|---|
| `data` | the **fixtures** that must exist before the run (the records the use case acts on) |
| `input` | the use case's declared **starting values** |
| `steps[].enter` | the values the **actor actually types** at that step |
| `steps[].choose` | **which alternative** the actor selected, where the step offers a `choice` |
| `expect` | the expected **outcome**, `assert` checks, and where relevant `rule` / `api-status` |
| `steps[].results` | **simulation only** — what an operation *would* have returned, for a walk with no application running. A test IGNORES it and uses the real result. |

`results` is the one field that is not test data. It exists so the simulator can evaluate a branch
with nothing running; a test that read it would be asserting against its own fixture rather than
against the application.

### The actor's choices

Where a step's page operation offers a **`choice`**, the scenario must say which option the actor
took (`choose: cancel-draft`). Without it the scenario does not state what the actor did and the
branch taken would be arbitrary.

This is also what makes choice coverage possible: a choice option no scenario ever selects is an
untested path through a real business outcome.

The **fields** a scenario enters come from the **page spec**, not the use case — the use case
declares the page and the control; the page declares what can be filled in.

### A scenario must EXECUTE, not merely exist

A scenario file that nothing runs is **inert data that satisfies a static gate** — condition
coverage would report "complete" because a YAML file names a condition, not because anything
proved it. That is the false green this whole model is built to prevent, reappearing one layer up.

The scenario is the **canonical** execution specification; Gherkin is one presentation of it.
Every scenario is therefore **compiled into an executable `.feature`** and run by the project's
Cucumber suites:

```text
tests/scenarios/<uc>/<id>.yaml          the canonical scenario (authored)
        ↓ generated
tests/use-cases/<layer>/<uc>.feature    executable, run by the suite
        ↓ execution
reports/evidence/tests-{api,ui}/        the run log — the evidence coverage is computed from
```

**One feature file per use case, per layer** — `tests/use-cases/api/request-leave.feature`,
`tests/use-cases/ui/request-leave.feature`. The use case's scenarios become the `Scenario:` blocks
*inside* it, so the file boundary matches the specification boundary: open one file and see every
way that use case can end, side by side. Fixtures common to them sit once in a `Background:`.

They live in **`tests/use-cases/`**, separate from hand-written suites (`tests/api/`, `tests/ui/`).
Mixing generated and authored `.feature` files in one directory is how someone edits a derived file
and loses the edit on the next generation.

```gherkin
# use-case: request-leave        ← generated from tests/scenarios/request-leave/
Feature: Request Leave

  # scenario: employee-cancels-before-submitting
  # proves: Cancelled Draft Is Not Routed
  Scenario: Employee cancels before submitting
    Given a employee "employee-sarah":
      | field | value          |
      | name  | Sarah Okonkwo  |
    When the actor starts the use case "request-leave"
    And at step "prepare-request" the actor enters:
      | field     | value      |
      | leaveType | annual     |
      | startDate | 2026-09-01 |
      | endDate   | 2026-09-04 |
    And at step "prepare-request" the actor chooses "cancel-draft"
    Then the outcome is "draft-cancelled"
    And the following hold:
      | expression                                |
      | context.leaveRequest.status === "cancelled" |
```

The steps above are not free prose — they are the **closed grammar** defined by
[[use-case-step-adapter]], which is what a single generic adapter binds to. The generator emits
that grammar and nothing else; a use case adds a `.feature`, never a step definition.

The mapping is mechanical:

- **`data` / `input`** → `Given` steps that establish fixtures and the use case's input;
- **`steps[].enter`** → `When` the actor supplies those field values on the step's page;
- **`steps[].choose`** → `When` the actor fires that control (the choice is what selects the branch);
- **`expect.outcome` / `expect.assert`** → `Then` steps asserting the outcome and each condition
  check;
- **`expect.rule` / `expect.api-status`** → `Then` the response carries that status and names that
  rule concept-id — the assertion whose run-log trace rule coverage is computed from.

A scenario is generated into the suite for **each layer its proven conditions declare in
`test-layers`** — `api` conditions into `tests/use-cases/api/`, `ui` conditions into
`tests/use-cases/ui/`. A condition declaring a layer whose suite has no corresponding scenario is
not proven at that layer, however many other tests exist.

The project's test scripts must therefore **run `tests/use-cases/**`** alongside the hand-written
suites. A generated feature no script executes is the same defect as no feature at all.

Concretely, `mde:test` runs a cucumber profile **per layer** (`tests/use-cases/cucumber.api.mjs`,
`tests/use-cases/cucumber.ui.mjs`), so an `api` condition and a `ui` condition are each actually
executed rather than one layer standing in for both. The steps bind to the generic adapter
([[use-case-step-adapter]]); the scaffold ships both profiles and the adapter.

Each generated `Scenario:` carries a **`@scenario:<id>`** tag — the machine link back to its source
YAML, which the adapter also reads to key evidence — plus **`# proves: <condition-id>`** comments
naming the conditions by id (the title follows in prose for the reader), and
the file carries `# use-case: <slug>` — so a failing test traces back to its scenario, and through
`proves` to the condition it was meant to discharge.

**Regeneration, not hand-editing.** The `.feature` is derived: editing it directly is discarded on
the next generation, and a `.feature` whose scenario no longer exists is orphaned and must be
removed.

### Coverage-driven generation

Scenarios are generated from the use-case graph, not invented to a target count:

```text
use-case graph → discover branches, outcomes, choices, conditions
              → compare with the scenario inventory
              → generate the missing ones
```

A use case normally needs scenarios for: the successful path; each important alternate outcome;
each business-rule rejection; invalid or missing information; authorization; and **each choice
option** the actor can take.

### Business rules are never named by a scenario, except on a rejection

A scenario does not declare which rules it exercises — the use case cannot reference rules, so
neither can its proof. A **rejection** scenario asserts the rule's concept-id on the rejection
response (`expect.rule`), which the run log captures; rule coverage is then computed as
`rule catalogue − rules fired` from that evidence.

## Rationale

**Why `proves` joins on id, not title.** A title is editable business prose — a reword would
silently orphan every scenario that proved that condition, and the orphaning would look like a
coverage gap appearing from nowhere.

**Why the denominator comes from the DSL, not the scenarios.** A denominator drawn from the tests
lets an obligation nobody wrote a scenario for vanish from both sides of the comparison and
report as covered.

**Why an outcome alone is not proof.** Two conditions can end at the same outcome — *"incomplete
request stays draft"* and *"cancelled draft is not routed"* may both end at a draft. A scenario
asserting only `outcome:` lets condition coverage count a condition proven when nothing specific
to it was ever checked. The same argument drives `path`: two scenarios can share an outcome and
differ entirely in how they got there.

**Why mutually exclusive claims are the worst false green.** No run reaches two terminal
branches, so a scenario claiming both proves at most one while `conditionCoverage` counts them
all. The conditions most worth proving — the rejections, the refusals — are exactly the ones
silently skipped.

## Audit

Judge whether the scenarios **prove their conditions** or merely reach the right outcome.

For a sample: does each scenario's `assert` check something specific to the condition it claims to
prove, or does it stop at `outcome:` — in which case two different conditions ending the same way
are indistinguishable and neither is really proven? Does a scenario at a step offering a `choice`
say which option the actor took? Are the entered fields ones the page spec actually declares?

Report each scenario as **proving** (asserts what its condition specifically requires) or
**nominal** (reaches an outcome and asserts nothing that distinguishes it).

## Checks

- Does every scenario validate against the test-scenario schema, with a `scenario` id, a
  `use-case`, a non-empty `proves`, and an `expect.outcome`?
  · evidence: `tests/scenarios/**/*.yaml`
  · when: static
- Does every **condition** declared by an in-scope use case have at least one scenario naming it in
  `proves` — and does every `proves` **id** name a condition some use case actually declares?
  · evidence: `conditionCoverage` — declared conditions vs. scenario `proves` lists
  · when: static
- Does every condition carry a **stable `id`**, unique within its use case, and does every scenario
  `proves` reference that **id** rather than the editable `title`? A join on prose breaks silently
  the first time someone rewords a title.
  · evidence: `conditions[].id` uniqueness + `proves` entries matching ids, not titles
  · when: static
- Does each scenario describe **one executable path** — are the conditions it proves all
  dischargeable by a single run, rather than claiming mutually exclusive results (approval and
  rejection, success and refusal, return and waiver) from one execution?
  · evidence: the conditions in `proves` vs. `expect.outcome` and the branches they require
  · when: static + AI review
- Does the scenario carry its **real data** in the declared places — `data` fixtures, `input`
  starting values, `steps[].enter` actor-entered values, `steps[].choose` the selected alternative,
  `expect` the outcome/status/assertions — and is `steps[].results` used **only** for simulation
  (never read by a test as though it were an application result)?
  · evidence: the scenario's fields vs. their declared roles
  · when: static + AI review

Verification predicate (specification for a future collector; not executable):

```text
# conditionIds (app.conditionIds): every condition needs a STABLE id, unique within its use case,
# and every scenario's `proves` must reference an id — not a title. The failure this prevents is
# silent: joining on an editable business title means the first reword orphans the scenarios that
# prove it, and coverage reports a gap (or worse, nothing at all joins and it reports covered).
WHEN  $app.conditionIds.inScope IS "true"
THEN  $app.conditionIds.ok IS "true"
  ELSE "condition ids are missing, duplicated, or referenced by title — ${$app.conditionIds.missingCount} condition(s) with no stable `id` (${$app.conditionIds.missing}), ${$app.conditionIds.duplicateCount} duplicate id(s) within a use case (${$app.conditionIds.duplicates}), and ${$app.conditionIds.byTitleCount} scenario `proves` entr(ies) referencing a TITLE instead of an id (${$app.conditionIds.byTitle}). Give every condition an id and join on it; titles stay freely editable."
```

Verification predicate (specification for a future collector; not executable):

```text
# scenarioPathSplit (app.scenarioPathSplit): a scenario must be ONE executable path. Proving
# several conditions is fine when one run discharges them all; claiming mutually exclusive
# terminal results (approve + reject, success + unauthorized, return + waiver) is not — no run
# reaches two terminal branches, so the scenario proves at most one while coverage counts them all.
WHEN  $app.scenarioPathSplit.inScope IS "true"
THEN  $app.scenarioPathSplit.ok IS "true"
  ELSE "scenario(s) claim mutually exclusive outcomes from one execution — ${$app.scenarioPathSplit.conflictCount}: ${$app.scenarioPathSplit.conflicts}. One run reaches ONE terminal branch; split each materially different path into its own scenario file with its own real data, or coverage counts rejections/refusals as proven when nothing exercised them."
```
- Does each scenario's `use-case` resolve to a real use case, and its `expect.outcome` to an
  outcome that use case declares?
  · evidence: scenario `use-case` / `expect.outcome` vs. the use-case DSL
  · when: static
- Does each scenario **assert something specific to its condition** (`expect.assert`), rather than
  stopping at the outcome — so two conditions reaching the same outcome are distinguishable?
  · evidence: `expect.assert` per scenario vs. the conditions it proves
  · when: static + AI review
- At a step whose page operation offers a **`choice`**, does the scenario declare which option the
  actor took (`choose`), and is **every choice option** exercised by some scenario?
  · evidence: scenario `steps[].choose` vs. the DSL's `choice[].invokes`
  · when: static + AI review
- Do the fields a scenario enters (`steps[].enter`) exist in the **page spec** for the page that
  step targets (the use case declares the page and control; the page declares the fields)?
  · evidence: `steps[].enter` keys vs. the page spec's Data Covered
  · when: static + AI review
- Does a **rejection** scenario assert the rule's concept-id (`expect.rule`) and the expected
  status, so the run log carries the evidence rule coverage is computed from?
  · evidence: `expect.rule` + `expect.api-status` on rejection scenarios
  · when: static + requires-environment
- Is every scenario **compiled into an executable `Scenario:`** in
  `tests/use-cases/<layer>/<use-case>.feature`, carrying `# scenario: <id>` and `# proves: <title>`
  trace comments — and do the test scripts actually run `tests/use-cases/**`? A scenario file no
  suite executes is inert data satisfying a static gate: condition coverage would report complete
  because a YAML file names a condition, not because anything proved it.
  · evidence: `tests/use-cases/**/*.feature` referencing each scenario id + the run script glob
  · when: static
- Does each scenario execute at **every layer its proven conditions declare** in `test-layers`
  (an `api` condition into the API suite, a `ui` condition into the UI suite)?
  · evidence: generated `.feature` per layer vs. the conditions' `test-layers`
  · when: static
- Did the scenarios **actually run and pass** — does the captured run log show each scenario id
  with its result, so condition coverage rests on evidence rather than on a file existing?
  · evidence: `reports/evidence/tests-{api,ui}/` run logs naming each scenario id
  · when: requires-environment
