# Go

`mde go [goal]` (said to the agent)

Proceed, verify, fix, and again, to the Goal: [`mde proceed`](proceed.md), [`mde verify`](verify.md), and the fixes it calls for, stage after stage, without waiting at each, until the Goal's last stage is done, or the work is blocked. It is the user's standing approval of each stage that passes. `mde go <goal>` records the Goal first, as `mde proceed <goal>` does.

Do what `mde proceed` says, then go on:

1. **The Strategy.** One the user chose is used. With none recorded, propose one and wait for the choice: the Strategy is the user's, and `mde go` does not choose it. From then on, go on without stopping.
2. **Each stage: proceed, verify, fix.**
   - **Proceed:** do the stage's work, as [How a stage runs](../strategy/guided.md#how-a-stage-runs) says, its Targets verified in the loop as their output is produced (`mde verify --current`: generate, verify, fix).
   - **Verify:** when its Targets are completed, run `mde verify` yourself, the whole, whatever the Strategy: it writes the Evidence, so what `mde go` approves is proven, not only looped. The audit too, where the Strategy calls for it ([Controlled](../strategy/controlled.md)).
   - **Fix:** everything it reports failed or short, then verify once more ([Verify](verify.md), step 3): each failure gets one fix; one left after it is a Finding (step 5).
3. **A stage done and passing** is approved by `mde go`: record it in Status under **Approved**, the stage, the date, its state, and *by `mde go`*; say which of its Targets are completed, verified since, and audited since; start the next stage. Under [Prototype](../strategy/prototype.md), each step is shown in Status, not waited on: the user's corrections come when they look, as a new `mde proceed` or `mde go`.
4. **A question.** Take the default the Method, the industry pattern, or the Specs give, record it as a [Question](../metamodel/work/questions.md) with the default taken, and go on: the user may change it later. Stop only for a decision no default can make: one that costs money, reaches outside the project (an account, a credential, a service), cannot be undone, or contradicts the Goal.
5. **A Finding** (a failure left after its one fix, *same as the last run*): record it, and go on with the work that does not depend on it. A stage whose Targets do not pass is not approved by `mde go`: when nothing else is left in it, stop, with the stage failed or blocked and what is left open. Never waive a Check, weaken one, or move past a failure: that is the user's decision ([Proceed](proceed.md), step 4).
6. **The last stage done.** Say whether the Goal looks achieved and what shows it, as `mde proceed` does; the user decides, and sets the next Goal. `mde go` does not start another Goal or slice.

**Where it stops,** say once, in Status and to the user: what was done (the stages approved by `mde go`), the Questions answered by default, the Findings, and why it stopped (the Goal's last stage done, a decision only the user can make, or a stage that does not pass).

`mde go` lasts until it stops, or the user says anything else: a new instruction ends it, and `mde proceed` takes up one stage at a time again. It approves the stages it moves on from, nothing more: never a waiver, a release ([`mde release`](release.md)), or the user's review ([`mde review`](review.md)).
