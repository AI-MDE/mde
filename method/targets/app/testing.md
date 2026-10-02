---
type: target
id: testing
title: Testing
---

# Testing

What good tests look like, and how to check them: tests prove behavior, not just that files exist or the application builds. Their results are evidence, governed by the [evidence](evidence.md) Target.

## Applies when

- the work implements or changes behavior: a use case, business rule, entity operation, page, or integration;
- the work writes or changes tests or the test harness.

## Governs

The test suites, their scenarios and adapters, and their captured output.

## Outputs

| Output | Where | When |
|---|---|---|
| Behavioral scenarios (use cases, business rules, acceptance) | `tests/` (for example `tests/use-cases/`, `tests/business-rules/`), with their step adapters | per use case and business rule |
| API tests | `tests/api/` | per capability with an API |
| UI tests | `tests/ui/` | per capability with a user interface |
| Unit tests | the unit runner's location | for isolated internal behavior |
| Test reports, logs, screenshots | `evidence/tests/` | per run |
| Coverage | `evidence/coverage/` | when coverage is measured |

## Rules

### Running the tests

- Record the command for each test category and for the complete suite, with any setup such as a database, in the technology Specs, so a person or an AI can run them without asking. Declare `mde:test` so `mde verify` runs them.
- Run focused tests while building where useful; at the dedicated verification activity run tests for the selected scope, and before a guided release run the complete required suite. A commit may remain unverified.
- A failing, skipped, or missing required test is a [Finding](../../metamodel/work/finding.md): fix it or record it. Never delete, skip, or weaken a test to get a pass.

### Choosing the technique

Use the unit runner for isolated internal behavior; executable behavioral scenarios for use cases, business rules, and acceptance; integration tests for real boundaries; UI tests for interactions that need a browser. Reuse scenario data across layers, and do not prove the same thing twice without purpose.

### Scenarios

- Derive scenarios from the requirements and design, not from the code. Each records its fixtures, actor and context, actions, expected outcome, and assertions; it covers the relevant normal, boundary, and failure cases, and its fixtures reset controlled fictional data repeatably and isolate it.
- Write use-case, business-rule, and acceptance scenarios as readable Gherkin `.feature` files run by Cucumber, unless the project adopted an equivalent (recorded, with equivalent evidence). Tag each scenario with the spec it proves (for example `@assign-employee-to-project`, `@allocation-cap`), so test coverage can be derived from the reports.
- A business rule needs satisfying and violating cases, including boundaries, and its rejection asserts on the rule's id in the structured error ([API](api.md#validation-errors-and-status-codes)), not a generic status. Rules may be exercised through use cases or a dedicated suite; do not require duplicates.
- Steps drive the real operations or UI with scenario-visible data and assert effects. Missing step adapters are reported as unexecuted tests, never as passing scenario files; the test entry point actually runs every required suite. A scenario that exists but never ran does not count.
- The same operation set that has endpoints ([API](api.md#boundary-and-coverage)) has scenarios.

### UI tests

- Every role-permitted entity operation a page renders has a UI scenario that performs it through the running application. Coverage is measured against the required operations (the entity's operations, filtered to what the role may do), not what the UI happens to show; a rendered operation with no performing test is a gap.
- UI tests drive a real browser (Playwright, Selenium, Cypress, or the stack's equivalent): navigate to the running application, sign in or select the role, use real controls through stable selectors, perform the operation end to end, and assert the outcome. A suite whose steps read source files, match strings in generated code, or change local variables is not a UI test, however green Cucumber reports it.
- Assert behavior, not presence. For a mutating operation, complete the round trip and assert an observable outcome: a created record is retrievable (in the list, or after a reload), an update persists, a search returns the seeded record. Asserting only that a control is visible is a defect: it passes even when Save is wired to the wrong record.
- Capture a screenshot at the end of each UI scenario, pass or fail, and at the point of failure, from the actual run, under `evidence/tests/screenshots/` with the scenario and run in the filename. A missing capture is reported; never substitute a stale or generated image. Use fictional data and protect sensitive values in screenshots.

### Captured output

- Every executable check (install, build, typecheck, tests, coverage, migrate, seed) saves its real output under `evidence/tests/logs/` (`install.log`, `build.log`, `typecheck.log`, `test.log` with a machine-readable report, `migrate.log`, `seed.log`), referenced from the Evidence Package. A check claimed passed with no captured output does not count.
- Logs are UTF-8 without a byte-order mark. A plain PowerShell redirect or `Out-File` writes UTF-16 with a BOM, which reads as binary; use `Out-File -Encoding utf8`, a shell that writes UTF-8, or let the runner write the file. A UTF-16 log is a defect even when its content is right.
- Every suite that drives the running application (API, UI, business rules) also captures the application's own log: it sets `LOG_PATH` to a suite-specific file next to its report (for example `evidence/tests/ui/run.log`). The runner's output proves the assertions passed; only the application's log proves the server-side path ran. Each mutating or search scenario's captured log must show the request it claims (and, for a write, its transaction); a silent log for a claimed operation is a defect.
- When cross-boundary evidence is needed, correlate test requests with the application's execution (a scenario or run id carried with the request and logged). Correlation values are sanitized, never let test metadata bypass validation, authorization, or production controls, and are never a substitute for asserting the effect.

### Classifying checks

Classify each check by the evidence it needs: inspecting an artifact, running something, needing an environment, or semantic review. Repair routine setup within scope. A check that cannot run is recorded as blocked or unexecuted, with its cause and the next action; inspecting the code is no substitute for running it. Unexecuted checks are always distinguished from passed ones; the Strategy decides whether they block.

### Reports and coverage

- Reports come from the real current run: scenario, the obligation it proves, layer, inputs, expected and actual results, assertions, and evidence references, with pass, fail, and not-executed counted separately. Use the runner's machine and human reports, or a designed aggregation; failed runs are reported too.
- Produce a Cucumber HTML report per category under `evidence/tests/`.
- Whether code coverage is required, and its threshold and scope, are decided explicitly by the project. Instrument the relevant suites and layers, including integration and UI runs where the stack allows, combine measurements correctly, and name what could not be measured. Values come from real instrumentation, never made-up summaries; behavioral coverage is a separate obligation from the line percentage.

## Checks

- Are test commands recorded and `mde:test` declared, with scoped tests run for the verification activity and the full required suite before guided release?
- Do all required behavioral obligations have readable, traced scenarios with executed evidence, and are rule cases discriminating (asserting the rule id), not generic?
- Does every step drive real operations or UI and assert effects, with missing adapters reported as unexecuted?
- Does every role-permitted operation a page renders have a UI scenario that performs it in a real browser and asserts an observable outcome, with a screenshot from the run?
- Is every executable check's output captured as UTF-8 under `evidence/tests/logs/`, and does each suite driving the application capture its server log, showing the requests its scenarios claim?
- Are unexecuted and blocked checks visible, never shown as passed?
- Do reports come from the current run, with failures and not-executed scenarios visible? Is coverage instrumented for real, with its threshold explicitly adopted and unmeasured parts named?
