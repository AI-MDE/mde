---
type: concept-type
title: Strategy
description: Reusable guidance describing how a goal or declared behavior should be approached.
icon: 🧭
---

# Strategy

Strategy is the behavioral realization of concerns declared by the model. It guides how an AI, human, or supporting tool approaches a Goal and Current Work.

The Method offers three Strategies, each one file in `strategy/`: [Prototype](../../strategy/prototype.md), [Guided](../../strategy/guided.md), and [Controlled](../../strategy/controlled.md), which builds on Guided. Guided and Controlled share the stage pages in `strategy/stages/`. Current Work links the active Strategy. A new Goal may select a different Strategy.

Every Strategy works through the same default sequence of stages (Requirements, Architecture, Design, App skeleton and tooling, Backend, Frontend, Testing, Docs), taking those the Goal needs; moving from one stage to the next is the user's decision. In every Strategy the agent verifies each Target it produces in the loop (generate, verify, fix), running it itself. The Strategies differ mainly in when the whole is verified and audited: delayed (Prototype, Guided: when the user asks, and before a release) or immediate (Controlled: at the end of every stage).

Strategy selects whether Targets are used, which outputs and checks are in scope, and the timing and rigor of verification and Evidence. It may define activities, controls, gates, dependencies, warnings, review expectations, release conditions, and waiver behavior.

Strategy does not define the knowledge types it operates on. It uses the applicable model.

## Who owns what

A standard is defined once, applied deliberately, and verified with real evidence:

| Responsibility | Owner |
|---|---|
| Work activities, the Targets that apply, sequencing, gates, verification timing and rigor, waivers | Strategy |
| What adequate output is, and the Checks that prove it (the Testing Target's [baseline](../../targets/app/testing.md#baseline) among them) | Target |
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
verification: delayed        # optional | delayed | immediate
```

- `targets: architecture` keeps every Target the architecture lists (`specs/architecture/overview.md`, from the stack) whose conditions hold for the application (its `needs`: a user interface, a database, an integration, a deployment). A list (`targets: [prototype, business-requirements]`) names them instead.
- `verification`: when the **whole** is verified (`mde verify` over every Target, writing the Evidence) and audited, and how much it gates the work: `optional` (the Evidence is information, never a gate), `delayed` (when the user asks, and before a release), or `immediate` (at the end of every stage). It never decides whether the agent checks its own work: in every Strategy, the agent verifies each Target it produces in the loop (`mde verify --current`), runs it itself, and fixes what it reports ([How a stage runs](../../strategy/guided.md#how-a-stage-runs)).

The result is recorded in [`work/targets.json`](targets.md) ([Goal](goal.md#keeping-the-goal-in-step)), so it is reviewed when this Strategy, or the architecture, changes. A Target not started yet is *later*, neither pending nor failed. Started, it is *in progress* (measured and shown, not graded) until the agent records its work completed; from then on it is graded ([What the records decide](targets.md#what-the-records-decide)). The Goal's scope, and the scopes the records name, then limit what each Target counts. The Strategy's own guidance, in its body, says the rest.

## Waivers

Only the user waives. A waiver names a box of the Evidence (an item id, such as `frontend-exercised`) or a single Check (its id, such as `end-to-end-tests/screenshots-left`), with the reason and the date, and is recorded in `work/targets.json`, under `waived` on the Target's record ([Work Targets](targets.md)). The agent records a waiver the user gives explicitly; it never infers one from silence or urgency. A waived box or Check is reported as **waived**, never as passed; the Strategy decides whether waived counts toward a gate (Controlled: passed or waived, before a release).
