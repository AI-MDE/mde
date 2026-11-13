# Testing

Proving that the application behaves as the Specs say, and keeping the proof as evidence. What must be proven, and what good tests and evidence look like, is in the Targets: the [Testing baseline](../../targets/app/testing.md#baseline) and the [evidence](../../targets/app/evidence.md) Target. This page says only when, and how strictly. A stage of the [Guided](../guided.md) Strategy.

**Targets:** [testing](../../targets/app/testing.md), [evidence](../../targets/app/evidence.md).

## Control

Test while building: the behavior scenarios are written in Design, from the Specs, and the tests the Testing baseline calls for are written as each stage builds against them, in every Strategy that keeps the Testing Target. This stage does not write the first tests: it completes the coverage the baseline asks for, runs the whole suite, and keeps the evidence. A commit may precede formal verification, but no stage that builds is complete until its tests exist and pass. Before a release, run the complete suite. Never delete, skip, or weaken a test to get a pass.

The stage's work is verified once it is written, by the agent; the whole is verified as the stage completes, and audited when the Goal is claimed ([Verify and audit](../guided.md#verify-and-audit)): nothing builds on the tests and the evidence, so a late Finding is a local fix. The stage is complete when its Checks have passed or the user has waived them; known gaps stay visible as Findings.

## Verify

Verify the stage's work once it is written, not after each file: `mde verify --current`, fix everything it reports, and verify once more ([How a stage runs](../guided.md#how-a-stage-runs), step 4). Run it yourself, as part of the stage; never ask the user to. Report the stage only when its Targets pass, or with the Finding a repeated failure left.
