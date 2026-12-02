# Use Case revision — proposal for review

Status: **on trial** as the preview build Feature [enhanced-use-case](../../method/features/business-requirements/enhanced-use-case.md) (Method 0.3.120, tools 0.3.187), with the recommended answers to the decisions below. To stop the trial: `status: off` in its front matter, or delete it, then recompile the Targets.

## Why

A use case today is prose plus a separate list. Its **Flow** is free text, and its **Invoked Entity Operations** list says which operations it uses, but not *where*. Three things suffer:

1. **The prototype can't follow it.** The Workbench's use-case wizard walks the Flow, so it has to guess from verbs ("selects", "supplies", "creates") which line runs which operation. It works on HRProto, but it's a guess.
2. **Nothing can check the flow against the model.** A step can claim the system "creates the assignment" while the operations list has no Create, and nothing notices.
3. **Things that used to be modeled were lost** in the Feature cleanup (`ed81144`, Oct 1): steps as business interactions, alternatives anchored to the step where they happen, named outcomes, explicit waits, and the journey between use cases ("preceded by").

There is also a dangling reference: [use-case.md](../../method/metamodel/requirements/behavior/use-case.md) still says "its behavior is a `usecase` block in the Markdown DSL", and the DSL has no such block.

The old answer was a YAML block in every use case. It was retired for good reasons: nobody reviewed it, and it duplicated the prose. This proposal brings the ideas back **in the Markdown people already write and read**, with three small conventions the tools can parse.

## The proposal

### 1. Each Flow step names the operations it runs

A step is one business interaction: **the actor acts, and the system responds**. The operations that step actually runs are listed under it, as nested bullets in the same form as today's Invoked Entity Operations lines (a link to the entity, a dash, the operations):

```markdown
## Flow

1. The Coordinator selects the project to staff.
   - [Project](../project/project.md) — Read
2. The Coordinator selects the employee and reviews their current assignments.
   - [Employee](../../employee-records/employee/employee.md) — Read
   - [ProjectAssignment](../project/project-assignment.md) — Read
3. The Coordinator proposes the assignment (responsibility, dates, allocation); the system checks the dates and the employee's capacity, and records it.
   - [ProjectAssignment](../project/project-assignment.md) — Create
4. The Coordinator sees the commitment on the project.
```

- A step with no operation (seeing a result, a decision made outside the system) has no bullets.
- The actor's input and the system's response belong to **one** step. Today's "3. supplies…" and "4. System validates and creates…" become a single step.
- **Invoked Entity Operations is no longer written.** It's derived from the steps (the union of their bullets), so it can never disagree with the Flow. Authorization derivation, `mde verify`, and the Workbench read the derived list.

### 2. Named outcomes, and alternatives anchored to a step

**Outcome** lists the use case's possible endings, each named, with what is then true (its postcondition):

```markdown
## Outcome

- **Assigned** — the commitment exists for the employee, project, dates, and allocation.
- **Refused** — no new commitment; the coordinator was told why (dates or capacity).
- **Cancelled** — the coordinator stopped before proposing; nothing changed.
```

**Alternatives / Conditions** says, for each alternative, at which step it branches, on what condition, what happens, and where it goes: another step, or an outcome.

```markdown
## Alternatives / Conditions

- **At 3, the allocation would exceed 100%** — the system refuses and shows the employee's current commitments → back to 3, or **Refused**.
- **At 3, the dates fall outside the project or the employment** — the system refuses → back to 3, or **Refused**.
- **At any step, the Coordinator cancels** → **Cancelled**.
```

The format is `**At <step>, <condition>** — <what happens> → <step | **Outcome**>`. The main Flow ends in the first outcome. Today's **Postconditions** and **Output** sections fold into the outcomes.

### 3. Waits are steps

When the use case pauses until someone else acts or time passes, that's a step of its own, saying who, for what business event, and the deadline if there is one. The expiry is an alternative:

```markdown
3. **Waits** for the People Manager's approval of the allocation, at most 3 working days.
4. The Coordinator sees the approved commitment.

- **At 3, the People Manager rejects** → **Refused**.
- **At 3, no answer in 3 working days** — the request is escalated to HR → **Escalated**.
```

A wait names a business event, never a queue, poller or webhook. The prototype wizard shows a wait as a step that switches the acting role.

### 4. The journey: "Preceded by"

**Related Use Cases** may say which use case comes before this one, and which of its outcomes makes this one possible:

```markdown
## Related Use Cases

- Preceded by [Prepare client project](prepare-client-project.md), outcome **Prepared** (the project exists and is ready for staffing).
```

`mde verify` checks that the link resolves to a use case, that the named outcome exists, and that there is no cycle. Whether that outcome's postcondition *means* this use case's precondition stays an audit judgement, not a script.

### 5. Fewer sections

| Section | Proposal |
|---|---|
| Goal, Actors, Trigger, Preconditions, Flow, Alternatives / Conditions, Outcome, Related Use Cases, Features | **keep** |
| Invoked Entity Operations | **derived** from the Flow; not written |
| Postconditions, Output | **fold into** the named Outcomes |
| Input | **fold into** the step where the actor gives it |
| Context | **drop** (the data a step passes along is design, and the tests') |
| Related Pages | **drop** (pages are design, generated from the use cases by convention) |

## Worked example: HRProto, *Assign employee to project*

**Today** (abridged):

```markdown
## Flow
1. Coordinator selects Project and reads scope and dates.
2. Coordinator selects Employee and reads employment dates and existing ProjectAssignments.
3. Coordinator supplies responsibility, assignment dates and allocation percentage.
4. System validates the commitment and creates ProjectAssignment if all constraints hold.
5. Coordinator sees the employee commitment against the project.

## Alternatives / Conditions
Missing employee or project prevents assignment. Invalid dates or insufficient capacity are refused with no assignment; the coordinator may revise the proposal or cancel. Partial allocation is never automatic.

## Outcome
The specified commitment exists, or no new commitment exists after refusal or cancellation; …

## Invoked Entity Operations
- [Project](../project/project.md) — Read
- [Employee](…) — Read
- [ProjectAssignment](../project/project-assignment.md) — Read, Create
```

**Proposed:** the Flow, Outcome and Alternatives shown in sections 1 and 2 above. Same meaning, but:
- the wizard follows it exactly (no verb guessing);
- `mde verify` can see that step 3's Create exists on ProjectAssignment;
- each refusal has a named place in the flow and a named ending.

## What changes where

**Method**
- [use-case.md](../../method/metamodel/requirements/behavior/use-case.md): the structure above; the step, outcome, alternative, wait and "preceded by" forms; remove the dangling `usecase` block reference.
- [features/business-requirements/use-case.md](../../method/features/business-requirements/use-case.md): rules (a step is one interaction; operations under the step that runs them; every alternative anchored and ending somewhere; waits explicit with their expiry); Verify and Audit updated.
- [authorization.md](../../method/metamodel/design/model/authorization.md): derived from the steps' operations.
- [Prototype](../../method/features/prototype/prototype.md): the wizard walks the steps.
- The Use-Case Behavior Diagram can be drawn from the steps and alternatives instead of by hand. This is optional, and a follow-up.

**Tools**
- Runtime parser ([use-case-markdown.ts](../../tools/src/runtime/src/meta-model/use-case-markdown.ts)): steps with their operations, outcomes, alternatives, waits, and the predecessor; `operations` derived from the steps. It also reads the old Invoked Entity Operations list while applications migrate.
- `mde authorization` (`cli/authorization.mjs`), verify rows (`requirements-check.mjs`: use-case references; a new **Use case flow** row checking anchors, outcomes, and predecessors), the coverage, UI and terms checks that read operations.
- Workbench wizard ([use-case-walkthrough.js](../../tools/src/workbench/public/workbench/views/use-case-walkthrough.js)): one step per Flow step, showing exactly its operations; alternatives offered at their step; waits switch the role. The verb heuristics remain only for unmigrated use cases.

**Applications**
- `mde update` notes ask the agent to rewrite each use case: move each operation under the step that runs it, name the outcomes, anchor the alternatives. A script can't decide which step runs which operation, so the agent does it.
- Until then, the old form keeps working: the list is read, and the wizard guesses.

## Decisions for review

1. **Operations under the step, as nested bullets** (proposed), or inline at the end of the step line (`… records it. — ProjectAssignment: Create`)? Nested bullets reuse today's line format and keep the entity links.
2. **Stop writing Invoked Entity Operations** and derive it (proposed), or keep it written and have `mde verify` check it against the steps?
3. **One step per interaction**, actor and system together (proposed), or keep "System …" lines as steps of their own?
4. **Drop Context and Related Pages, fold Input/Output/Postconditions** (proposed)? Or keep any of them?
5. **"Preceded by"**: checked by `mde verify` for links, outcomes and cycles only (proposed), or not at all for now?
6. **Rollout**: Method and tools in one release, with the old form still read (proposed), or Method first, tools after?
