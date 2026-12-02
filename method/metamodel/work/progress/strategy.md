---
type: concept-type
title: Strategy
description: Reusable guidance describing how a goal or declared behavior should be approached.
icon: ♟️
---

# Strategy

Strategy is the behavioral realization of concerns declared by the model. It guides how an AI, human, or supporting tool approaches a Goal and Current Work.

The Method offers two Strategies, each one file in `strategy/`: [Prototype](../../../strategy/prototype.md), for a Goal that shows the application before it is built, and [Guided](../../../strategy/guided.md), the one for building it, with its step pages in `strategy/stages/`. The Strategy follows the Goal: a prototype Goal takes Prototype, a build Goal Guided. How closely the user follows the work is not a Strategy but the command: `mde proceed` stops for the user after each step, `mde go` goes on to the Goal. Current Work links the active Strategy. (Controlled, a stricter Guided, was retired in 0.3.165: its stage-by-stage verification and verified releases are Guided's now; a Goal that still names it reads as Guided.)

Guided works through Requirements, Architecture, the Capabilities (the skeleton, then each capability designed, built and tested together), and Docs, taking those the Goal needs; Prototype through its own four steps. Moving from one step to the next is the user's decision. In both the agent verifies each piece of work once it is written (produce, verify, fix), running it itself. They differ in their Targets and in how much the whole is verified: optional (Prototype), or staged (Guided, as [Verifying and auditing](../../../strategy/guided.md#verifying-and-auditing) says).

Strategy selects whether Targets are used, which outputs and checks are in scope, and the timing and rigor of verification and Evidence. It may define activities, controls, gates, dependencies, warnings, review expectations, release conditions, and waiver behavior.

Strategy does not define the knowledge types it operates on. It uses the applicable model.

## Who owns what

A standard is defined once, applied deliberately, and verified with real evidence:

| Responsibility | Owner |
|---|---|
| Work activities, the Targets that apply, sequencing, gates, verification timing and rigor, waivers | Strategy |
| What adequate output is, and the Checks that prove it (the Testing Target's [baseline](../../../targets/app/testing.md#baseline) among them) | Target |
| Reusable guarantees, and the Checks they contribute to Targets | Feature |
| The application's business behavior | Requirements |
| The mechanisms chosen | Architecture and Design |
| What was checked, and with what result | Evidence |
| Approval, acceptance of exceptions, waivers | the user |

A Strategy refers to a Target's criteria; it never copies them, and a Target never creates a workflow gate by itself. A Feature contributes Checks to a Target without activating it.

**Architecture constrains behavior; Strategy guides behavior.**

Strategy may discover or refine Architecture, but must not silently override an established architectural decision.

## Which Targets, how rigorously

Each Strategy states, in its front matter, how it picks the Goal's Targets from the architecture's candidates, and how rigorously it verifies them:

```yaml
targets: architecture        # the architecture's Targets, each kept when its conditions hold
verification: staged         # optional | staged
```

- `targets: architecture` keeps every Target the architecture lists (`specs/architecture/overview.md`, from the stack) whose conditions hold for the application (its `needs`: a user interface, a database, an integration, a deployment). A list (`targets: [prototype, business-requirements]`) names them instead.
- `verification`: when the **whole** is verified (`mde verify` over every Target, writing the Evidence) and audited, and how much it gates the work: `optional` (the Evidence is information, never a gate), or `staged` (the whole and the audits as [Verifying and auditing](../../../strategy/guided.md#verifying-and-auditing) says, and before a release). An older Method's `delayed` and `immediate` read as `staged`. It never decides whether the agent checks its own work: in every Strategy, the agent verifies each piece of work once it is written (`mde verify --current`), runs it itself, and fixes what it reports ([Verifying and auditing](../../../strategy/guided.md#verifying-and-auditing)).

The result is recorded in [`work/targets.json`](targets.md) ([Goal](goal.md#keeping-the-goal-in-step)), so it is reviewed when this Strategy, or the architecture, changes. A Target not started yet is *later*, neither pending nor failed. Started, it is *in progress* (measured and shown, not graded) until the agent records its work completed; from then on it is graded ([What the records decide](targets.md#what-the-records-decide)). The Goal's scope, and the scopes the records name, then limit what each Target counts. The Strategy's own guidance, in its body, says the rest.

## Waivers

Only the user waives. A waiver names a box of the Evidence (an item id, such as `frontend-exercised`) or a single Check (its id, such as `end-to-end-tests/screenshots-left`), with the reason and the date, and is recorded in `work/targets.json`, under `waived` on the Target's record ([Work Targets](targets.md)). The agent records a waiver the user gives explicitly; it never infers one from silence or urgency. A waived box or Check is reported as **waived**, never as passed; the Strategy decides whether waived counts toward a gate (Guided: passed or waived, before a release).

## Changing the Strategy

The user changes the Strategy by saying so, in plain words ("let's just prototype this", "now build it"); there is no command for it. The agent then:

1. **Records it**: `strategy` in `work/goal.md`'s front matter, the Goal's *Strategy* section, and Current Work's Strategy link, all three the same; and, in [Status](status.md), the change, its date, and why.
2. **Proposes the Goal's Targets anew**, from the new Strategy's logic ([Which Targets, how rigorously](#which-targets-how-rigorously)), and records them once the user agrees: in [`work/targets.json`](targets.md), a Target the new Strategy adds is listed with `{ "*": {} }`, and one it drops gets `leftOut` on `*`, with the reason. The records of work already done stay, as history; nothing is deleted.
3. **Brings the work up to the new rigor**, depending on the direction:
   - **Stricter** (Prototype to Guided). Approvals stay scoped to what the user saw, and switching approves nothing. From Prototype, follow Guided's [transition from Prototype](../../../strategy/guided.md#from-a-prototype): assess the work against the new Targets, then choose the steps still needed. What fails is work, like any other.
   - **Looser** (Guided to Prototype). Nothing is redone: the gates relax from now on. A Target the looser Strategy drops is `leftOut` with the reason, so its work and records stay for a later switch back.
4. **Says what changed** in its reply: the Targets added and dropped, the verification and audits now due, and the steps still ahead.

A change of Strategy never changes the Goal's scope or its Specs on its own; when the new Strategy suggests one, the agent proposes it as it would any change to the Goal.