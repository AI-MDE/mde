---
type: verification-view
title: Verification — testing
---

# Verification — testing — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the testing target: these check blocks live
     HERE and nowhere else. targets/app\testing.md holds the
     generation behavior; targets/audit/testing.md holds the audit concerns. -->

### Captured command output  `[feature: captured-command-output]`

- Is every executable check's output captured as UTF-8 under `evidence/tests/logs/`, and does each suite driving the application capture its server log, showing the requests its scenarios claim?

### Measured code coverage  `[feature: coverage-threshold]`

- Do reports come from the current run, with failures and not-executed scenarios visible? Is coverage instrumented for real, with its threshold explicitly adopted and unmeasured parts named?

### Behavior scenario traceability  `[feature: gherkin-traceability]`

- Are behavioral scenarios readable and traced: each tagged with the spec it proves, and every entity operation with an endpoint also covered by a scenario?

### Readable test data  `[feature: readable-test-data]`

- Is every step a phrase of the Test Vocabulary, with no undefined step and no step definition outside it (`mde verify`, Tests row)?
- Are records named by display label, never by id, and is shared data a shared background rather than copied tables?
- Does every guard the design names have a rejection scenario tagged `@rule:<rule>`, and every use case and entity operation a scenario (`mde verify`, Tests row)?

### Required-operation UI coverage (§7)  `[feature: required-operation-ui-coverage]`

- Does every role-permitted operation a page renders have a UI scenario that performs it in a real browser and asserts an observable outcome, with a screenshot from the run?

### Verification check classification  `[feature: static-vs-executable-classification]`

- Are unexecuted and blocked checks visible, never shown as passed?

### Test request correlation  `[feature: test-correlation-id]`

- Can selected test requests be correlated with actual application execution?
- Are correlation values sanitized and safe for logs?
- Do assertions verify effects in addition to the correlation marker?

### Test scenarios  `[feature: test-scenarios]`

- Do all required behavioral obligations have readable, traced scenarios with executed evidence, and are rule cases discriminating (asserting the rule id), not generic?

### Test style by layer  `[feature: test-style-by-layer]`

- Does each kind of behavior use the technique suited to it, without proving the same thing twice?

### Running the tests  `[feature: testing-running-the-tests]`

- Are test commands recorded and `mde:test` declared, with scoped tests run for the verification activity and the full required suite before guided release?

### UI execution screenshots  `[feature: ui-screenshots]`

- Does every UI scenario have a screenshot from the actual run, pass or fail, with missing captures reported?

### Use-case execution evidence and report  `[feature: use-case-execution-report]`

- Do reports come from the current run, with failures and not-executed scenarios visible?
- Does every test report show not-run and skipped scenarios as such, and does every scenario name the spec ids it proves?

### Behavior test adapters  `[feature: use-case-step-adapter]`

- Does every step drive real operations or UI and assert effects, with missing adapters reported as unexecuted?
