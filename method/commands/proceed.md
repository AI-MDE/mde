# Proceed

`mde proceed [what]` (said to the agent)

The user's one word for "go on": start, continue, or move to the next step, whichever the work needs now. Read the state of the work (`work/goal.md`, [`work/targets.json`](../metamodel/work/progress/targets.md), `work/current/README.md`, `status.md`, `questions.md`) and do the first of these that applies:

1. **No Goal yet.** Record the Goal in `work/goal.md`, in the user's words (`mde proceed <goal>` gives it), with its scope in its front matter when it is part of the application. The Strategy follows the Goal: [Prototype](../strategy/prototype.md) for a prototype, [Guided](../strategy/guided.md) to build; ask when the Goal does not say which, and link it in `work/current/README.md`. Say which steps the work takes and which it skips, leave `work/targets.json` empty (`{}`) until the architecture is settled, and start the first step. With no root `mde.json`, establish it first ([bootstrap](../bootstrap.md)).
2. **Questions answered.** Put the knowledge in the owning Specs, move each answered [Question](../metamodel/work/progress/questions.md) under `## Resolved`, and go on.
3. **A step under way.** Continue it, as the Strategy and the step's page say. `mde proceed <what>` narrows it (a capability, an entity, a use case, a page).
4. **A step done.** Proceeding is the user's approval of it: record it in Status under **Approved** ([Status](../metamodel/work/progress/status.md)), with the date and its state. Say first which of its Targets are completed, verified and audited, and which are not; a step left failed or blocked is recorded so, with the user's waiver of what did not pass. Then start the next step, or the next capability.
5. **The last step done.** Say whether the Goal looks achieved and what shows it; the user decides, and sets the next Goal.

Only the user proceeds: never infer it from silence or from the ability to continue. [`mde go`](go.md) is the user's standing approval to proceed to the Goal. Natural language works as well ("go ahead", "looks good, carry on", "let's build a leave tracker").
