# Goals, Work, and Strategies

How a project moves: the user sets a Goal and a Strategy, the work goes through stages, and each stage is recorded, checked, and reported. For the broader relationship between Meta-model, Architecture, Goal, Strategy, and Work, see [MDE Operating Concepts](operating-concepts.md).

## The flow

```text
Goal (+ Strategy) → stages, each:
  reads Work, Specs, App → plans its output and activity
  AI activity guided by Targets (compiled from Features), shaped by the Meta-model
    → output: Specs and/or App
  → Work records it; what was created traces to the Specs it realizes
  → when verification runs: mde verify proves the Targets' Checks,
    a second agent audits the rest → Evidence
      on a failure: one fix, verify again, then stop and report
  → Status: passed / failed / blocked on a question, + recommended next step
  → the user moves to the next stage (moving on is the approval)
Goal looks achieved → the AI says so → the user decides, and sets the next Goal

At any time, outside the flow:
  the user corrects the flow
  a Review: the user's feedback and decisions, in the Workbench
```

## Goal

A Goal describes the result the user wants to achieve. Record it in `work/goal.md`. Requirements describe the application; the Goal describes the work being pursued. The AI may say the Goal is achieved; the user decides.

## The contract: what the Goal promises

A Goal is a contract, set in layers:

- **The architecture** offers the candidate Targets, from its stack.
- **The Goal** sets the scope: the whole application, or a slice of it (`scope: { capabilities: [...] }` in `work/goal.md`), and names its Strategy.
- **The Strategy** keeps the architecture's Targets that apply, by its own logic and each Target's conditions (a user interface, a database…), and sets how rigorously they are verified.
- **The Specs** say how many: the entities, use cases, pages, and Features in that scope.
- **The implementation** gets them done, and `mde verify` measures it.

The Evidence page shows this contract as it stands: one box for everything that must be proven, grouped by Target, from the moment the Goal is set. A box is *pending* until a run measures it, *later* until the work reaches its Target's stage, and *out of scope* outside the Goal's slice or when deliberately deferred. `mde verify` only fills the boxes in; a new use case, page, or Check appears at once, as a pending box.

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

## Verify, audit, and review

The work is checked three ways, by three different actors:

- **Verify** is what MDE does by script. `mde verify` builds the application, runs its tests, measures what of the Specs is built and tested, and checks the design, the schema, and the diagrams. It writes the result to `evidence/README.md`, the page the Workbench shows as the Evidence dashboard.
- **Audit** is what MDE asks a second agent to judge: a fresh session that did not build the work reads the Specs, drives the running application, and judges what no script can, each concern with a verdict and the witness behind it. Its reports are kept in `evidence/audit/`.
- **Review** is yours: your feedback and decisions, given at any time in the Workbench (annotations, and reviews of a set of Specs). It is not a step of the flow and does not hold it up, unless you ask for a formal review, for example at a checkpoint in your own Strategy.

`/verify` runs the verification, then the audit. Verification and audit inform your review; they never replace it.

## Current Work

`work/current/README.md` records what is being worked on and links the selected Strategy. Beside it are the status, the open questions, and the findings; [Current Work](../method/metamodel/work/current-work.md#location) lists everything `work/` may hold. Proof of the built application is Evidence, in `evidence/`, not Work.

## Commands

You move the work with the Method's [commands](../method/commands), said to the AI: `/proceed` (start, continue, or move to the next stage), `/verify` (verify, then audit), `/review` (act on your reviews and annotations), and `/release`. They express intent to the AI, and are distinct from the executable CLI commands `mde init`, `mde workbench`, `mde verify`, and `mde update-app`.

## Authority

Read the [Method bootstrap](../method/bootstrap.md) and [Method model](../method/README.md) for the operating contract. Commands express intent; tools supply capabilities. Neither replaces the selected Strategy or the user's instructions.
