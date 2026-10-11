# Verify

`mde verify [scope]` (said to the agent: it runs the `mde verify` tool, then hands the audit to a second agent)

Checks the output in scope (the current stage's, without a scope) against its Targets, and keeps the result as Evidence. It does two things, and keeps them apart:

1. **Verify.** Run `mde verify`. It proves by script and test run the Checks in each Feature's *Verify* (compiled into `targets/verification/<target>.md`): build, tests, coverage, diagrams, schema, Features, use cases, UI. It writes the [Evidence Package](../metamodel/evidence/evidence-package.md) (`evidence/README.md`), reporting each Check of each Target kept on its own: passed, failed, not run, not applicable, or waived. A Check no `mde verify` row measures is proven by scenarios tagged `@feature:<feature>/<promise>` (its id); so is each promise of each optional Feature the application applies, on each object that applies it. Write them when the Target or the Feature applies, rather than leaving a Check not run.
2. **Audit.** What no script can judge is the second agent's, through [`mde audit`](audit.md): start it as a sub-agent when your tool can start one; otherwise tell the user, in the report, to open a new session and say `mde audit` there. The agent doing the work never audits its own output. Until the audit has run, the Evidence Package shows it not done, never passed.
3. On a failure, fix it once and verify again. If it still fails, stop: record it as a [Finding](../metamodel/work/finding.md) and leave the decision to the user. Never weaken a Check, a test, or a Target to get a pass, and never satisfy one with its shape alone (a placeholder file, a stub, an empty handler, a diagram of what does not exist): the audit reports it as fake, and it is a Finding against the work.
4. Report in Status: passed, failed, or blocked, for the verification and the audit separately, with what was checked, what was not, and the recommended next step. Never present an unrun check or an unaudited concern as passed, an inapplicable one as passed, or a waiver as anything but the user's.

When verification runs on its own (after every stage, or only when asked), and whether it includes the audit, is the Strategy's: see [Controlled](../strategy/controlled.md) and [Guided](../strategy/guided.md).

Review is the user's: their decisions on the output, through [`mde review`](review.md). Verify and audit inform it; they never replace it.
