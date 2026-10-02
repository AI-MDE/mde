# Testing

Proving that the application behaves as the Specs say, and keeping the proof as evidence. Part of the [Strategy](README.md).

**Targets:** [testing](../targets/app/testing.md), [evidence](../targets/app/evidence.md).

## Always

- Record the command that runs each test category and the complete suite, with any setup such as a database, in the project's technology Specs, so a person or an AI can run them without asking. Declare `mde:test` so `mde verify` runs them.
- Before committing a step, run the tests that cover what it changed. Before a release, run the complete suite.
- A failing, skipped, or missing required test is a [Finding](../metamodel/work/finding.md): fix it or record it. Never delete, skip, or weaken a test to get a pass.
- Results go to `evidence/` as the [Evidence Package](../metamodel/evidence/evidence-package.md) and its details define: test reports, screenshots, and coverage.

## Control

- **soft** — Test what matters for the current risk. A manual check or smoke test is enough for low-stakes, easily reversible work; record what was checked. Add real tests where a mistake would be expensive or hard to notice. No tool, threshold, or report format is mandated until the project adopts one.
- **strong** — Every use case, business rule, and acceptance condition in scope is proven by a test, as below.

## Behavioral testing (strong)

- Write use-case, business-rule, and acceptance scenarios as Gherkin `.feature` files run by Cucumber, tagged with the spec they prove (for example `@assign-employee-to-project`, `@allocation-cap`). Keep internal unit tests in the unit runner; do not duplicate the same scenarios in both.
- Produce a [Test Report](../metamodel/evidence/test-report.md) per category under `evidence/tests/`.
- Capture a screenshot at the end of each UI scenario, pass or fail, and at the point of failure, under `evidence/tests/screenshots/`. Report a failure to capture one.
- Produce [Test Coverage](../metamodel/evidence/test-coverage.md) and, when coverage is required, [Code Coverage](../metamodel/evidence/code-coverage.md) under `evidence/coverage/`, instrumenting integration and UI runs where the stack allows.
- A project may use another behavioral-testing tool; record the substitution and its equivalent evidence rather than dropping these expectations.
