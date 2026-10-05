# Goals, Work, and Strategies

How a project moves: the user sets a Goal and a Strategy, the work goes through stages, and each stage is recorded, checked, and reported. For the broader relationship between Meta-model, Architecture, Goal, Strategy, and Work, see [MDE Operating Concepts](operating-concepts.md).

## The flow

```text
Goal (+ Strategy) → stages, each:
  reads Work, Specs, App → plans its output and activity
  AI activity guided by Targets (compiled from Features), shaped by the Meta-model
    → output: Specs and/or App
  → Work records it; what was created traces to the Specs it realizes
  → verification against the Targets' Checks → Evidence
      on a failure: one fix, verify again, then stop and report
  → Status: passed / failed / blocked on a question, + recommended next step
  → the user moves to the next stage (moving on is the approval)
Goal looks achieved → the AI says so → the user decides, and sets the next Goal

At any time, outside the flow:
  the user corrects the flow
  a Review: the user's feedback and corrections to the Specs
```

## Goal

A Goal describes the result the user wants to achieve. Record it in `work/goal.md`. Requirements describe the application; the Goal describes the work being pursued. The AI may say the Goal is achieved; the user decides.

## Stages

Every Strategy uses the same default sequence:

```text
Requirements → Architecture → Design → App skeleton and tooling → Backend → Frontend → Testing → Docs
```

The AI takes the stages the Goal needs and skips the rest: a Goal to fix a page may start at Frontend. A stage names an outcome, not a kind of code. In a prototype the MDE runtime stands in for most of them: Backend is the runtime plus seed data, and there is no skeleton to generate (see [Prototyping](prototyping.md)).

Moving from one stage to the next is the user's decision, and it is the approval of the stage before. A release follows the sequence when the user asks for one.

## Strategy

The Strategy belongs to Method (`method/strategy/`), one file per Strategy; Work links the chosen one. The Strategies differ mainly in when verification happens:

| Strategy | Verification | Use it to |
|---|---|---|
| [Prototype](../method/strategy/prototype.md) | delayed and optional | show the application before building it, on the runtime against JSON data |
| [Guided](../method/strategy/guided.md) | delayed: when the user asks, and before a release | build with momentum; controls advisory |
| [Controlled](../method/strategy/controlled.md) | immediate: at the end of every stage | build with rigor; choices confirmed, releases verified |

Whatever the Strategy, a failed check gets one fix attempt; if it still fails, the work stops and reports, and the user decides.

## Review

A Review is the user's feedback and corrections to the Specs, given at any time in the Workbench. It is not a step of the flow and does not hold it up. A formal review the work waits for happens only when the user asks for one, for example at a checkpoint in their own Strategy.

## Current Work

`work/current/README.md` records what is being worked on and links the selected Strategy. Beside it are the status, the open questions, and the findings; [Current Work](../method/metamodel/work/current-work.md#location) lists everything `work/` may hold. Proof of the built application is Evidence, in `evidence/`, not Work.

## Commands

You move the work with the Method's [commands](../method/commands), said to the AI: `/proceed` (start, continue, or move to the next stage), `/verify`, `/review`, and `/release`. They express intent to the AI, and are distinct from the executable CLI commands `mde init`, `mde workbench`, `mde verify`, and `mde update-app`.

## Authority

Read the [Method bootstrap](../method/bootstrap.md) and [Method model](../method/README.md) for the operating contract. Commands express intent; tools supply capabilities. Neither replaces the selected Strategy or the user's instructions.
