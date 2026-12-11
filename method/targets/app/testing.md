---
type: target
id: testing
title: Testing
applies_when:
  - the work implements or changes behavior: a use case, business rule, entity operation, page, or integration
  - the work writes or changes tests or the test harness
stage: testing
---

# Testing

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What good tests look like, and how to check them: tests prove behavior, not just that files exist or the application builds. Their results are evidence, governed by the [evidence](evidence.md) Target.

It governs: The test suites, their scenarios and adapters, and their captured output.

## Outputs

| Output | Where | When |
|---|---|---|
| Behavioral scenarios (use cases, business rules, acceptance) | `tests/` (for example `tests/use-cases/`, `tests/business-rules/`), with their step adapters | per use case and business rule |
| API tests | `tests/api/` | per capability with an API |
| UI tests | `tests/ui/` | per capability with a user interface |
| Unit tests | the unit runner's location | for isolated internal behavior |
| Test reports, logs, screenshots | `evidence/tests/` | per run |
| Coverage | `evidence/coverage/` | when coverage is measured |

## Evidence

The rows of the Evidence Package this Target owns: what `mde verify` measures and reports for it, each by its id. Tools take a row's title and what it proves from here.

| Row | Title | Proves | Needs |
|---|---|---|---|
| tests | Tests | The application's own test suites pass (mde:test). | — |
| api-tested | API tested | Each of those is proven by passing tests through the API. | — |
| backend-exercised | Backend exercised | The share of the backend's code the tests ran. | — |
| pages-tested | Pages tested | Each page is used by passing end-to-end tests in the browser, with a screenshot after every step. | ui |
| page-operations | Operations tested through pages | Every operation of the Specs is performed through a page by a passing end-to-end test. | ui |
| screenshots | Screenshots | Every end-to-end scenario left a screenshot of each step, so its run can be read screen by screen. | ui |
| frontend-exercised | Frontend exercised | The share of the frontend's code the tests ran. | ui |
| scenarios | Scenarios | Every use case and business rule is proven by a scenario. | — |
| suite | Test suite | Scenario by scenario: what ran, and the result. | per-suite |

## Baseline

What an application built under this Target must prove, wherever the Target applies. The baseline is defined here once; a Strategy decides when it is verified and whether a shortfall blocks, never what it is. Each obligation applies when its condition holds, and the condition is a fact of the application, not a choice made to lower the bar. A manual check or a smoke test stands in for none of them.

| Obligation | Applies when | What it takes |
|---|---|---|
| **Behavior** | always | Every entity operation, use case, and business rule in scope has a passing scenario, tagged with what it proves; every business rule a scenario where it holds and one where it is refused; and every relevant refusal (authorization, a stale version, an invalid state). |
| **Domain** | the application has business rules | Every business rule is unit-tested on the domain type or rule unit that holds it, at its boundaries, without the database. |
| **API** | the application has an API | Those scenarios run through the API, against the running application. |
| **UI** | the application has an interactive user interface | Every operation a page offers is performed by a passing end-to-end scenario in a real browser, against the real backend and database, and every use case with a screen is walked through its main flow. Every step leaves a screenshot, and the suite's report shows them. A page, or a page operation, that no passing browser scenario performed is untested, whatever else proves it. The page inventory (`evidence/built/inventory.json`) reports every page generated, with the entities, operations, and use cases each covers. |
| **Persistence** | the application has durable storage | Every entity's create, update, and delete is followed, in a passing scenario, by a check of what was stored, read from the database itself (a scenario tagged `@storage`), and a refused write is checked not stored. |
| **Security and concurrency** | the Specs or the design name them (roles, authorization, versions, locks) | Each obligation they name has a scenario, including its refusal. |
| **Coverage** | the code can be instrumented | Backend and frontend runs are instrumented, and the share of code exercised is reported against the project's threshold: 80% of lines unless `mde.json` `coverage.threshold` sets another. A percentage is reported, never taken as proof of behavior. |
| **Artifacts** | always | The diagrams the Method requires of these Specs (the architecture and navigation diagrams included), the inventories, and the schema are delivered and current. |

An obligation whose condition does not hold is **not applicable**, said so with why; it is never counted as passed. Relaxing an obligation that applies, or making it conditional where it was not, is a decision the user records, not a quiet downgrade. Beyond the baseline, test what the risk calls for. `mde verify` measures each obligation; anything short of it keeps the Evidence from passing, and a page or a database left untested fails it.

## Composed behavior

### Captured command output  `[feature: captured-command-output]`

- Every executable check (install, build, typecheck, tests, coverage, migrate, seed) saves its real output under `evidence/tests/logs/` (`install.log`, `build.log`, `typecheck.log`, `test.log` with a machine-readable report, `migrate.log`, `seed.log`), referenced from the Evidence Package. A check claimed passed with no captured output does not count. Each run replaces its logs: no earlier run's or abandoned attempt's logs are kept beside the current ones (Git keeps the history).
- Logs are UTF-8 without a byte-order mark. A plain PowerShell redirect or `Out-File` writes UTF-16 with a BOM, which reads as binary; use `Out-File -Encoding utf8`, a shell that writes UTF-8, or let the runner write the file. A UTF-16 log is a defect even when its content is right.
- Every suite that drives the running application (API, UI, business rules) also captures the application's own log: it sets `LOG_PATH` to a suite-specific file next to its report (for example `evidence/tests/ui/run.log`). The runner's output proves the assertions passed; only the application's log proves the server-side path ran. Each mutating or search scenario's captured log must show the request it claims (and, for a write, its transaction); a silent log for a claimed operation is a defect.

### Measured code coverage  `[feature: coverage-threshold]`

- **Code coverage is always measured** for an application this stage builds, backend and frontend, in every Strategy. The threshold is 80% of lines unless the project sets another explicitly (`mde.json` `coverage.threshold`), and a part below it keeps the Evidence from passing. Instrument the relevant suites and layers, including integration and UI runs where the stack allows, combine measurements correctly, and name what could not be measured. Values come from real instrumentation, never made-up summaries; behavioral coverage is a separate obligation from the line percentage.

### End-to-end tests with screenshots  `[feature: end-to-end-tests]`

- **Every page operation in a real browser.** Each operation a page offers (create, edit, delete, each lifecycle operation, each use-case action) is performed by a passing end-to-end scenario against the application as `mde:start` runs it (its own backend and database, emptied before each scenario), its outcome asserted on the screen and after a reload. Each use case with a screen is walked through its main flow as its actor, signed in through the login page. A page or page operation no passing browser scenario performed is untested, whatever an API scenario proves.
- **Screenshots** of every step that changes the screen, at the end, and at a failure, under `evidence/tests/screenshots/e2e/<feature>/<scenario>/NN-<step>.png`, from the actual run.
- **Traced and run by role.** Scenarios are Gherkin tagged `@e2e`, with the use case, each page (`@page:<page>`) and each operation performed (`@<entity>.<operation>`); controls are found by their accessible names ([stable selectors](../../features/web-ui/stable-selectors.md)), never by position. The frontend runs instrumented, leaving its coverage in `evidence/coverage/raw/frontend/`. `mde:e2e` runs them, from `mde:test`.

### Behavior scenario traceability  `[feature: gherkin-traceability]`

- Use-case, business-rule and acceptance scenarios are Gherkin `.feature` files run by the stack's own Gherkin runner (cucumber-js on Node, Reqnroll on .NET), so the scenario's text is what runs, tagged as [readable test data](../../features/testing/readable-test-data.md) says; every entity operation with an endpoint has one.

### Readable test data  `[feature: readable-test-data]`

- **Gherkin with tables, in business language.** Records are created and checked through tables and named by their display labels, never ids. Steps are a few generic phrases, each implemented once over the entity model, never per entity or page; shared records are a shared background.
- **Tagged with what they prove**, which is all `mde verify` and Coverage read: the use case (`@log-service-request`), each entity operation (`@service-request.submit`, with `@refusal` when refused), each business rule (`@rule:<id>`), each Feature promise it proves (`@feature:<id>/<promise>`, once per Feature, on any object that applies it), a build Feature Check no row measures (`@feature:<feature>/<check>`), `@storage` for a read-back from the database, `@e2e` and `@page:<page>` in the browser.
- **Each business rule both ways**: where it holds, and where it is refused naming its id (`error.rule`), at its boundaries.
- **Each entity's writes checked in the database itself**, by a passing `@storage` scenario.

### Required-operation UI coverage (§7)  `[feature: required-operation-ui-coverage]`

- Coverage through pages is measured against the operations each role may perform, not what the pages happen to show; a scenario asserts the outcome (the record retrievable after a reload, the update persisted), never only that a control is visible ([end-to-end tests](../../features/testing/end-to-end-tests.md)).

### Verification check classification  `[feature: static-vs-executable-classification]`

- A check that cannot run is recorded as blocked or unexecuted, with its cause; reading the code never stands in for running it.

### Test request correlation  `[feature: test-correlation-id]`

- Where a test needs to show the server-side path it caused, its requests carry a run or scenario id the application logs; the effect is still asserted.

### Test scenarios  `[feature: test-scenarios]`

- Scenarios come from the requirements and the design, never from the code, and are written before it, with each capability's design ([Capabilities](../../strategy/stages/capabilities.md)): each use case's flow, alternatives and outcomes; each business rule where it holds and where it is refused (asserting the rule's id, [API](../../features/api/business-rule-responses.md)), at its boundaries; the refusals the Specs name (by role, a stale version, an invalid state). Fixtures reset fictional data repeatably.
- **Each business rule is also unit-tested on the domain type or rule unit that holds it**, at its boundaries, without the database ([rules on the domain](../../features/server/engineering-for-reuse.md)).

### Test style by layer  `[feature: test-style-by-layer]`

Use the unit runner for isolated internal behavior; executable behavioral scenarios for use cases, business rules, and acceptance; integration tests for real boundaries; UI tests for interactions that need a browser. Reuse scenario data across layers, and do not prove the same thing twice without purpose.

### Running the tests  `[feature: testing-running-the-tests]`

- `mde:test` runs every suite (setup such as a database included), so a person, an agent, or `mde verify` runs them without asking; the commands are in the developer README.
- A failing, skipped, or missing required test is a [Finding](../../metamodel/work/feedback/finding.md): fix it or record it; never delete, skip, or weaken one. Each Evidence item below its Want is work: close it, or delay it in `work/targets.json` with a reason; never lower a Want.

### Operation coverage  `[feature: ui-design-operation-coverage]`

- Every use case, and every operation it invokes, is proven by a test scenario tagged with the use case or the `entity.op`, and every business rule by one that accepts and one that refuses. A test proves what was built, so this is the testing Target's, not the UI design's: a design or a prototype has no tests to prove it with (Method 0.7.18).

### UI execution screenshots  `[feature: ui-screenshots]`

- Every UI scenario leaves screenshots from the actual run, pass or fail, as [end-to-end tests](../../features/testing/end-to-end-tests.md) says; a missing capture is reported, never replaced by a stale or generated image.

### Use-case execution evidence and report  `[feature: use-case-execution-report]`

- Reports come from the current run, with pass, fail and not-executed counted apart; each suite's runner writes its own report into `$MDE_RESULTS_DIR` ([what MDE's tools read](../../architecture/formats.md)).

### Behavior test adapters  `[feature: use-case-step-adapter]`

- Step adapters drive the real operations or pages and assert their effects; a scenario whose steps are missing is unexecuted, never passing.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/testing.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
