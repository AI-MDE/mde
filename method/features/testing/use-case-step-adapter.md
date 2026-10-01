---
type: feature
id: use-case-step-adapter
title: Use-case step adapter
origin: mde
impacts:
  - testing
default: n/a
---

# Use-case step adapter

## Purpose

Make the generated `tests/use-cases/**/*.feature` files **executable** — by fixing the step
grammar they are generated into, and binding that grammar, once, to a **generic** adapter that
drives the running app.

`test-scenarios` defines the canonical scenario and says it compiles to a `.feature`.
`gherkin-traceability` requires that `.feature` to actually run. Neither says **what sentences the
generator emits** — and without a fixed vocabulary the two ends cannot meet: the generator invents
prose per use case, and no step definition matches it. The scenarios then exist, satisfy the static
gates, and never execute. That is precisely the false green the condition model exists to prevent,
one layer down.

So the grammar is **closed and finite**. A new use case adds a `.feature` file; it never adds a
step definition.

## Impact on testing

### The step grammar is CLOSED

Every generated step is one of these forms, and nothing else. `<...>` are the only variable parts.

```gherkin
# ── fixtures (scenario.data) ─────────────────────────────────────────────
Given a <entity> "<fixture-id>":
  | field | value |
  | ...   | ...   |

# ── the use case's input (scenario.input) ────────────────────────────────
Given the use case input:
  | field | value |
  | ...   | ...   |

# ── the actor arrives (implicit first page step) ─────────────────────────
When the actor starts the use case "<use-case-slug>"

# ── steps[].enter — field values on the step's page ──────────────────────
When at step "<step-id>" the actor enters:
  | field | value |
  | ...   | ...   |

# ── steps[].choose — the control fired ───────────────────────────────────
When at step "<step-id>" the actor chooses "<control>"

# ── expect.outcome ───────────────────────────────────────────────────────
Then the outcome is "<outcome-id>"

# ── expect.path ──────────────────────────────────────────────────────────
Then the path taken is:
  | step |
  | ...  |

# ── expect.assert — one row per expression ───────────────────────────────
Then the following hold:
  | expression |
  | ...        |

# ── expect.rule / expect.api-status (rejection scenarios) ────────────────
Then the response status is <status>
Then the response names the rule "<rule-concept-id>"
```

**`at-step` is in the sentence.** The step id is the join key conditions and evidence already use;
putting it in the Gherkin is what lets one adapter know *where in the use case it is* without
parsing narrative. It is also what keeps a scenario readable against the behaviour diagram.

**The data stays visible.** Every value the scenario supplies appears in a table in the feature
file, satisfying `gherkin-traceability`'s living-documentation requirement — the adapter reads the
table, it does not hold hidden fixtures. A generator that pushes values into step code instead of
tables produces a decorative feature even though it runs.

**No `entity.op` ids in the prose.** The grammar never quotes a dotted operation id; the step id and
control name are business-level. This satisfies the existing leaked-op-id check by construction.

### One adapter, two layers

The same grammar binds to **two** implementations, selected by the cucumber profile — this is what
lets one scenario prove a condition at whichever layer its `test-layers` declares:

| grammar | `api` layer | `ui` layer |
|---|---|---|
| `a <entity> "<id>"` | seed via the repository/API | seed via the repository/API (same) |
| `the actor starts the use case` | resolve the use case's first step | navigate to the step's page |
| `the actor enters` | accumulate into the pending request body | fill the page's form fields |
| `the actor chooses "<control>"` | issue the operation the control invokes | click the control |
| `the outcome is` | map the response to the outcome id | assert the page state for that outcome |
| `the following hold` | evaluate against the response context | evaluate against the read-back context |
| `the response names the rule` | assert the structured error field | assert the surfaced error |

The **use case's own DSL** supplies the mapping from `<step-id>`/`<control>` to the concrete
operation, page, and route — the adapter resolves it at run time rather than hard-coding a route
per scenario.

### Evidence capture is the adapter's job

The adapter writes each executed scenario to `reports/evidence/tests-{api,ui}/` — the scenario id,
the conditions it `proves`, the outcome reached, the path walked, and on a rejection the **status
and the rule concept-id**. `conditionCoverage` and `ruleEvidence` are computed from that log.

Evidence is captured at the adapter, not in each scenario.

### Regeneration

The `.feature` files and the step-definition file are both **generated/scaffolded, never
hand-edited**. The step file changes only when *this feature* changes — not when a use case is
added. A `.feature` containing a sentence outside the grammar is a generator defect, and fails
the check below rather than being patched with a bespoke step.

## The compiler and the adapter are METHOD CODE, not per-app work

Both halves ship with the method — an app never hand-writes either:

| half | lives at | does |
|---|---|---|
| compiler | the contract catalog maintenance procedure | `tests/scenarios/**.yaml` → `tests/use-cases/<layer>/<uc>.feature`, emitting **only** the closed grammar, with every value in a visible table |
| adapter | `method/templates/testing/use-case.steps.template.mjs` | binds the grammar to the running app, layer-selected by `MDE_LAYER` |
| DSL reader | `method/templates/testing/use-case-model.template.mjs` | resolves `<step-id>` + `<control>` → the concrete operation, from the use case's own DSL |
| driver | `method/templates/testing/driver.template.mjs` | the browser driver the `ui` layer uses |
| profiles | `method/templates/testing/cucumber.{api,ui,service-rule}.template.mjs` | one per layer; `strict` so an unbound step fails rather than skips |
| fixtures | `method/templates/testing/test-fixtures.template.ts` | alias → row seeding, so a scenario names records in business language |

**Every one of these is copied into an app unchanged.** The only per-app content is the fixture
router's `ENTITIES` / `ROLE_ENTITIES` maps, which are *generated* from the entity and role specs —
not hand-written, or a renamed column becomes a 500 at seed time instead of a spec change.

An app that reimplements the DSL reader re-earns two silent defects: parsing `choice:` onto a
single `invokes` keeps only the **last** option (a three-way decision resolves one control and the
other two appear not to exist), and resolving a control to the **first** `api` operation on the
step makes every choice invoke the same operation — so the branch is decided by an operation the
actor never chose, and the test still passes for the one path that happens to match. Both are
fixed in the shipped reader; neither is obvious from a failing test.

The compiler reads each condition's `test-layers` from the use-case DSL to decide which
layers a scenario is emitted into, falling back to the scenario's own shape (a `rule` or
`api-status` implies `api`) when the DSL declares none.

`mde:test` runs `test:uc:gen` **first**, so the features are regenerated from the scenarios on
every run: a hand-edit to a generated `.feature` is overwritten rather than silently kept, and a
scenario deleted from `tests/scenarios/` cannot leave an orphaned feature behind.

### The script contract

`mde:test` must run these stages, in this order — the names are the contract, so a reviewer and a
gate can both find them:

| stage | does |
|---|---|
| `test:uc:gen` | regenerate the features from `tests/scenarios/` |
| `test:uc:api` / `test:uc:ui` / `test:uc:service-rule` | run each layer's profile |
| `test:uc:report` | build `reports/use-cases/<uc>.html` from the evidence |

`test:uc:report` runs **after** the suites regardless of their exit status — a report produced only
on green is worthless precisely when it matters.

**Naming a cucumber runner somewhere in `mde:test` does not satisfy this.** An app whose `mde:test`
is `test:api && test:business-rules && test:ui:cucumber` contains the word "cucumber" while
`tests/use-cases/` is executed by nothing — a green run that proved no condition. The
`useCaseHarness.scriptsOk` gate therefore joins on the **suite** (a `test:uc:*` stage, or the
method's `run-mde-test.mjs` aggregate runner), and the evidence gates read `run.jsonl` rather than
the report, because a report is generated whether or not anything ran.

Configure an aggregate test runner for the selected stack; it is the preferred
wiring: an `&&` chain short-circuits, so `test:uc:report` would never run on a failing suite —
producing a report only when it is least needed. The runner executes the stages in order, always
regenerates the reports afterwards, and exits with the first failing suite's status.

## Rationale

**Why the adapter resolves the DSL at run time.** Hard-coding a route per scenario would make the
adapter grow with the app. Resolving `<step-id>`/`<control>` through the use case's own DSL is
what keeps the adapter generic — and it is why a use case's realization (the design layer) is
what makes its scenarios runnable at all.

**Why evidence is captured at the adapter, not in the scenario.** Uniform, complete capture
depends on the scenario being unable to forget to record itself; a rule's firing is then logged
wherever it fires, rather than only where someone remembered to log it.

**Why the step file is stable.** Because the grammar is closed, the step definitions change only
when this feature changes — never when a use case is added. A sentence outside the grammar is
therefore a generator defect, not a gap to patch with a bespoke step.

## Audit

Judge whether the generated features **actually execute the use case** or merely parse.

- Does every step in every generated `.feature` match the closed grammar above? A sentence outside
  it means the generator improvised and no adapter binds it.
- Does the adapter resolve `<step-id>`/`<control>` **through the use-case DSL**, or does it carry a
  hand-written branch per use case? The latter reintroduces per-scenario glue and will rot.
- Does a run produce an evidence record for **every** scenario, including failures? A log that only
  records passes cannot support coverage.

Report the suite as **executable** (closed grammar, generic adapter, evidence for every scenario) or
**decorative** (bespoke prose, per-use-case glue, or no evidence).

## Checks

- Does every step line in `tests/use-cases/**/*.feature` match the **closed grammar** — so the
  generic adapter binds it and nothing silently fails to run?
  · evidence: each step line vs. the grammar forms
  · when: static
- Does a **step-definition adapter** exist (`tests/use-cases/steps/**`) and does `mde:test` run the
  `tests/use-cases/` profiles at both layers a condition can declare?
  · evidence: step-definition file(s) + the `mde:test` script invoking cucumber
  · when: static
- Did every generated scenario **actually run** — does `reports/evidence/tests-{api,ui}/` carry a
  record per scenario id with its outcome and result?
  · evidence: the run log vs. the generated scenario ids
  · when: requires-environment

Verification predicate (specification for a future collector; not executable):

```text
# Closed-grammar conformance (deterministic). A generated use-case feature may only contain the
# grammar's step forms. Anything else is generator improvisation that no adapter binds — the
# scenario would parse, report as present, and never execute the use case.
# (Comments, Feature/Scenario/Background/Examples headers and table rows are not step lines.)
EVERY $t IN $scope.trace WHERE $t.type IS "source"  AND  $t.path MATCHES "tests/use-cases/.*\.feature$"
THEN  $t.content NOT MATCHES "(?im)^\s*(Given|When|Then|And|But)\s+(?!(a |the use case input|the actor starts the use case |at step |the outcome is |the path taken is|the following hold|the response status is |the response names the rule ))"
  ELSE "a generated use-case .feature contains a step outside the closed step grammar (use-case-step-adapter) — no step definition binds it, so the scenario parses but never drives the use case; fix the GENERATOR to emit the grammar, do not hand-write a bespoke step"
```

Verification predicate (specification for a future collector; not executable):

```text
# If a work produced generated use-case features, the adapter that executes them must exist in
# the same app. A .feature tree with no steps/ dir is the decorative-trace failure mode, caught
# here at the work boundary rather than at review.
WHEN  $scope.trace MATCHES "tests/use-cases/.*\.feature$"
THEN  $scope.trace MATCHES "tests/use-cases/steps/.*"
  ELSE "generated use-case .feature files were produced with no step-definition adapter (tests/use-cases/steps/) — the scenarios cannot execute; scaffold the generic adapter"
```

Verification predicate (specification for a future collector; not executable):

```text
# Existing apps can drift after a method upgrade without producing package.json in the
# current work, so harness wiring is app-wide. Once generated use-case features exist,
# the shipped profiles must exist for every layer that actually has features.
WHEN  $app.useCaseHarness.inScope IS "true"
THEN  $app.useCaseHarness.profilesOk IS "true"
  ELSE "generated use-case features exist but cucumber profile file(s) are missing: ${$app.useCaseHarness.missingProfiles}. Copy tests/use-cases/cucumber.{api,ui,service-rule}.mjs from method templates for the layers this app generated."
```

Verification predicate (specification for a future collector; not executable):

```text
# The adapter, the DSL reader, the driver and the fixture router are COPIED from method
# templates (see above). This verifies the copy actually happened — a missing one is the
# reimplementation invitation the feature exists to prevent.
WHEN  $app.useCaseHarness.inScope IS "true"
THEN  $app.useCaseHarness.supportOk IS "true"
  ELSE "generated use-case features exist but the shipped harness support is incomplete. Missing support: ${$app.useCaseHarness.missingHarnessFiles}; fixture router present: ${$app.useCaseHarness.hasFixtureRouter}. Copy the method templates and generate the app-specific fixture router mappings."
```
