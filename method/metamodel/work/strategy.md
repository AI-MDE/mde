---
type: concept-type
title: Strategy
description: Reusable guidance describing how a goal or declared behavior should be approached.
icon: 🧭
---

# Strategy

Strategy is the behavioral realization of concerns declared by the model. It guides how an AI, human, or supporting tool approaches a Goal and Current Work.

The Method offers three Strategies, each one file in `strategy/`: [Prototype](../../strategy/prototype.md), [Guided](../../strategy/guided.md), and [Controlled](../../strategy/controlled.md), which builds on Guided. Guided and Controlled share the stage pages in `strategy/stages/`. Current Work links the active Strategy. A new Goal may select a different Strategy.

Every Strategy works through the same default sequence of stages (Requirements, Architecture, Design, App skeleton and tooling, Backend, Frontend, Testing, Docs), taking those the Goal needs; moving from one stage to the next is the user's decision. The Strategies differ mainly in verification: delayed (Prototype, Guided: when the user asks, and before a release) or immediate (Controlled: at the end of every stage).

Strategy selects whether Targets are used, which outputs and checks are in scope, and the timing and rigor of verification and Evidence. It may define activities, controls, gates, dependencies, warnings, review expectations, release conditions, and waiver behavior.

Strategy does not define the knowledge types it operates on. It uses the applicable model.

**Architecture constrains behavior; Strategy guides behavior.**

Strategy may discover or refine Architecture, but must not silently override an established architectural decision.

## Which Targets, how rigorously

Each Strategy states, in its front matter, how it picks the Goal's Targets from the architecture's candidates, and how rigorously it verifies them:

```yaml
targets: architecture        # the architecture's Targets, each kept when its conditions hold
verification: delayed        # optional | delayed | immediate
```

- `targets: architecture` keeps every Target the architecture lists (`specs/architecture/overview.md`, from the stack) whose conditions hold for the application (its `needs`: a user interface, a database, an integration, a deployment). A list (`targets: [prototype, business-requirements]`) names them instead.
- `verification`: `optional` (the Evidence is information, never a gate), `delayed` (when the user asks, and before a release), or `immediate` (at the end of every stage).

A Target is due once the work reaches its stage (each Target names its `stage`); before that it is *later*, neither pending nor failed. The Goal's scope then limits what each Target counts. The Strategy's own guidance, in its body, says the rest.
