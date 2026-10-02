# Testing

Proving that the application behaves as the Specs say, and keeping the proof as evidence. What good tests and evidence look like (running them, scenarios, UI tests, captured output, reports, coverage) is in its Targets. A stage of the [Guided](../guided.md) and [Controlled](../controlled.md) Strategies.

**Targets:** [testing](../../targets/app/testing.md), [evidence](../../targets/app/evidence.md).

## Control

Test while building when useful; a commit may precede formal verification. At the dedicated verification activity, run checks appropriate to the Goal and selected Targets. Before a release, run the complete required suite. Never delete, skip, or weaken a test to get a pass.

Test what matters for the current risk. A manual check or smoke test is enough for low-stakes, easily reversible work; record what was checked. Add real tests where a mistake would be expensive or hard to notice. No tool, threshold, or report format is mandated until the project adopts one.

**Controlled:** every use case, business rule, and acceptance condition in scope is proven by an executed behavioral scenario, and every role-permitted UI operation by a UI test, as the testing Target defines. Coverage is measured when the project requires it.
