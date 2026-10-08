# Verify

`/verify [scope]`

Checks the output in scope (the current stage's, without a scope) against its Targets, and keeps the result as Evidence. It does two things, and keeps them apart:

1. **Verify.** Run `mde verify`. It proves by script and test run the Checks in each Feature's *Verify* (compiled into `targets/verification/<target>.md`): build, tests, coverage, diagrams, schema, Features, use cases, UI. It writes the [Evidence Package](../metamodel/evidence/evidence-package.md) (`evidence/README.md`), reporting each Check of each Target kept on its own: passed, failed, not run, not applicable, or waived. A Check no `mde verify` row measures is proven by scenarios tagged `@feature:<feature>/<promise>` (its id); so is each promise of each optional Feature the application applies, on each object that applies it. Write them when the Target or the Feature applies, rather than leaving a Check not run.
2. **Audit.** Ask a second agent, a fresh session that did not build the output, to judge what no script can: each Feature's *Audit* for the Targets in scope (compiled into `targets/audit/<target>.md`), limited to the scope. It judges by reading the Specs and driving the running application, and reports each concern with a verdict and a witness. Keep its report in `evidence/audit/<target>.md` and link it from the Evidence Package. The agent doing the work never audits its own output.
3. On a failure, fix it once and verify again. If it still fails, stop: record it as a [Finding](../metamodel/work/finding.md) and leave the decision to the user. Never weaken a Check, a test, or a Target to get a pass.
4. Report in Status: passed, failed, or blocked, for the verification and the audit separately, with what was checked, what was not, and the recommended next step. Never present an unrun check or an unaudited concern as passed, an inapplicable one as passed, or a waiver as anything but the user's.

When verification runs on its own (after every stage, or only when asked), and whether it includes the audit, is the Strategy's: see [Controlled](../strategy/controlled.md) and [Guided](../strategy/guided.md).

Review is the user's: their decisions on the output, through [`/review`](review.md). Verify and audit inform it; they never replace it.
