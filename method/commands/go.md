# Go

`mde go [goal]` (said to the agent)

[`mde proceed`](proceed.md) from step to step, and capability to capability, without waiting at each, until the Goal is reached or the work is blocked. It is the user's standing approval of each step that passes. `mde go <goal>` records the Goal first, as `mde proceed <goal>` does.

1. **The Strategy and the architecture.** The Strategy follows the Goal; when the Goal does not say which, ask. Before anything is built, the architecture and stack the user confirmed are used; with none confirmed, propose them and wait ([Architecture](../strategy/stages/architecture.md)). From then on, go on without stopping.
2. **A fresh context for each step and each capability.** Run each as its own agent (a sub-agent, when your tool can start one), given the Strategy, the step's page, the Goal and Status, never the context of the steps before; keep your own context to their hand-offs. Each ends by writing Status: what it did, what passed, its Questions and Findings. When your tool cannot start one, go on in your own context, writing the same hand-off each time, so a new session takes the work up with `mde go`. A context carried from step to step is re-read on every step after it: it is what makes a long run cost.
3. **Each step and capability** is done, verified and audited as the Goal's Strategy says: [Guided](../strategy/guided.md#verifying-and-auditing) audits the requirements, the first capability and the end; [Streamlined](../strategy/prototype.md) verifies and **audits nothing unless the user asks** (`mde audit`), and after any audit its Findings are fixed and re-audited once ([audit](audit.md), step 6); approved when it passes: recorded in Status under **Approved**, *by `mde go`*, with which of its Targets are completed, verified and audited.
4. **A question.** Take the default the Method, the industry pattern or the Specs give, record it as a [Question](../metamodel/work/progress/questions.md) with the default taken, and go on. Stop only for a decision no default can make: one that costs money, reaches outside the project, cannot be undone, or contradicts the Goal.
5. **A Finding** (a failure left after its one fix): record it and go on with what does not depend on it. A step whose Targets do not pass is not approved: when nothing else is left, stop, with what is left open. Never waive, weaken, or move past a failure: that is the user's decision.
6. **The Goal claimed.** The last audits, as the Strategy says; then say whether the Goal looks achieved and what shows it. The user decides, and sets the next Goal.

**Where it stops,** say once, in Status and to the user: what was approved, the Questions answered by default, the Findings, and why it stopped.

`mde go` lasts until it stops, or the user says anything else. It approves the steps it moves on from, nothing more: never a waiver, a release ([`mde release`](release.md)), or the user's review ([`mde review`](review.md)).
