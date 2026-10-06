# Verify

`/verify [scope]`

Checks the output in scope (the current stage's, without a scope) against the Checks of its Targets, and keeps the result as Evidence.

1. Run `mde verify` for the checks a tool can run (build, tests, diagrams, schema, use cases, UI); it writes the [Evidence Package](../metamodel/evidence/evidence-package.md) (`evidence/README.md`).
2. Assess the other Checks of the Targets in scope (`targets/verification/<target>.md`) and record each result.
3. On a failure, fix it once and verify again. If it still fails, stop: record it as a [Finding](../metamodel/work/finding.md) and leave the decision to the user. Never weaken a Check, a test, or a Target to get a pass.
4. Report in Status: passed, failed, or blocked, with what was checked, what was not, and the recommended next step. Never present an unrun check as passed.

When verification runs on its own (after every stage, or only when asked) is the Strategy's: see [Controlled](../strategy/controlled.md) and [Guided](../strategy/guided.md).
