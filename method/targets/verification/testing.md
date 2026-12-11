---
type: verification-view
title: Verification — testing
---

# Verification — testing — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the testing target: these check blocks live
     HERE and nowhere else. targets/app\testing.md holds the
     generation behavior; targets/audit/testing.md holds the audit concerns. -->

### Captured command output  `[feature: captured-command-output]`

- `captured-command-output/output-captured` [testing · ask] Is every executable check's output captured as UTF-8 under `evidence/tests/logs/`, and does each suite driving the application capture its server log, showing the requests its scenarios claim?

### Measured code coverage  `[feature: coverage-threshold]`

- `coverage-threshold/coverage-real` [testing · ask] Do reports come from the current run, with failures and not-executed scenarios visible? Is coverage instrumented for real, with its threshold explicitly adopted and unmeasured parts named?
- `coverage-threshold/backend-exercised` [testing · check] Do the tests exercise the backend's code lines to the coverage threshold (`mde verify`, Backend exercised row)?
  ```check
  Then the tests must exercise the backend's code lines to the threshold
  ```
- `coverage-threshold/frontend-exercised` [testing · check] Do the tests exercise the frontend's code lines to the coverage threshold (`mde verify`, Frontend exercised row)?
  ```check
  Then the tests must exercise the frontend's code lines to the threshold
  ```

### End-to-end tests with screenshots  `[feature: end-to-end-tests]`

- `end-to-end-tests/page-operations-tested` [testing · check] Is every page operation performed by a passing browser scenario (`mde verify`, Operations tested through pages: every operation, not some), and every page of the inventory used by one (Pages tested)?
  ```check
  Then every operation must be tested through a page
  ```
- `end-to-end-tests/screenshots-left` [testing · check] Did every browser scenario leave its screenshots (`mde verify`, Screenshots: one set per scenario)?
  ```check
  Given the application has a user interface
  Then every browser scenario must leave its screenshots
  ```
- `end-to-end-tests/pages-tested` [testing · check] Is every page the application reports tested in the browser by a passing end-to-end scenario (`mde verify`, Pages tested row)?
  ```check
  Then every page reported must be tested in the browser
  ```

### Behavior scenario traceability  `[feature: gherkin-traceability]`

- `gherkin-traceability/scenarios-traced` [testing · ask] Are behavioral scenarios readable and traced: each tagged with the spec it proves, and every entity operation with an endpoint also covered by a scenario?

### Readable test data  `[feature: readable-test-data]`

- `readable-test-data/rules-proven` [testing · check] Does every business rule have scenarios tagged `@rule:<id>`, where it holds and where it is refused, and every use case and entity operation a scenario (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```
- `readable-test-data/terms-verified` [testing · check] Does every promise of every Feature the application applies have a passing scenario tagged `@feature:<id>/<promise>`, on an object that applies it (`mde verify`, Features row)?
  ```check
  Given the application has a backend
  Then every promise of every applied Feature must be proven by a passing scenario
  ```
- `readable-test-data/storage-checked` [testing · check] With a database: is every entity's storage checked against the migrated database by a passing scenario (`mde verify`, Storage tested row: every entity, not some)?
  ```check
  Given the application declares a database
  Then every `entity`'s writes must be read back from the database by a passing test
  ```

### Required-operation UI coverage (§7)  `[feature: required-operation-ui-coverage]`

- `required-operation-ui-coverage/rendered-operations-performed` [testing · test] Does every role-permitted operation a page renders have a UI scenario that performs it in a real browser and asserts an observable outcome, with a screenshot from the run?

### Verification check classification  `[feature: static-vs-executable-classification]`

- `static-vs-executable-classification/unexecuted-visible` [testing · ask] Are unexecuted and blocked checks visible, never shown as passed?

### Test scenarios  `[feature: test-scenarios]`

- `test-scenarios/api-requirements-tested` [testing · check] Is every requirement the API realizes proven through the API by passing scenarios, none failing, missed, or left untested (`mde verify`, API tested row)?
  ```check
  Then every requirement the API realizes must be tested
  ```
- `test-scenarios/rules-unit-tested` [testing · ask] Is every business rule unit-tested on the domain type or rule unit that holds it, at its boundaries (just inside and just outside), without the database?

### Running the tests  `[feature: testing-running-the-tests]`

- `testing-running-the-tests/commands-recorded` [testing · ask] Are test commands recorded and `mde:test` declared, with scoped tests run for the verification activity and the full required suite before guided release?

### Operation coverage  `[feature: ui-design-operation-coverage]`

- `ui-design-operation-coverage/use-cases-proven` [testing · check] Is every use case, and every operation it invokes, proven by a test scenario tagged with the use case or the `entity.op` (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```

### UI execution screenshots  `[feature: ui-screenshots]`

- `ui-screenshots/screenshots-captured` [testing · ask] Does every UI scenario have a screenshot from the actual run, pass or fail, with missing captures reported?
