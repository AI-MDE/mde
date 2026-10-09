---
type: concept-type
title: Goal
description: The result the user is ultimately trying to achieve.
icon: 🎯
---

# Goal

A Goal is the result the user is ultimately trying to achieve.

The user owns the Goal and controls the journey. AI may recommend useful next work but does not impose a rigid path.

When the Goal looks achieved, the AI says so, with what shows it; the user has the final word, and sets the next Goal.

## The contract: Goal, Strategy, Specs, implementation

The Goal sets the contract for the work, in layers, each with one job:

| Layer | Decides | Recorded in |
|---|---|---|
| Architecture | the candidate [Targets](../../targets/README.md), from the selected stack | `specs/architecture/overview.md` front matter (`stack`, `targets`) |
| **Goal** | **the scope**: the whole application, or a slice of it (capabilities) | `work/goal.md` front matter (`scope`) |
| **Strategy** (the Goal's) | which of the architecture's Targets apply, by its own logic, and how rigorously they are verified | `work/goal.md` front matter (`strategy`); the Strategy's own front matter (`targets`, `verification`) |
| **Targets** (the Goal's) | the Targets this Goal is held to: what the Strategy's logic keeps from the architecture's, as agreed with the user | `work/goal.md` front matter (`targets`) and its *Targets* section |
| Specs | **how many**: the entities, use cases, pages, and applied Features in that scope (the *Want*) | the Specs |
| Implementation | **how many are done** (the *Have*), as `mde verify` measures it | the App area, measured into Evidence |

So the Goal and its Strategy set the foundation before the objects are known: for this scope, these kinds of things must exist and be proven (every use case walked in the browser, every write checked in the database, every applied Feature's promises proven). The Specs turn that into numbers as they are written; the implementation closes the gap. The [Evidence Package](../evidence/evidence-package.md#outline-want-and-have) shows exactly this: its boxes come from the Goal and Strategy, its Wants from the Specs, its Haves from `mde verify`.

## Structure

`work/goal.md` states the Strategy, the scope, and the Targets, in its front matter for tools and in its text for people:

```markdown
---
type: goal
title: Customers and equipment, end to end
strategy: guided
scope:
  capabilities: [customer-equipment-management]
targets: [business-requirements, architecture, application-design, api-design, ui-design, persistence-design, api, persistence, server, web-ui, testing, evidence, documentation, dev-setup, run-app]
leftOut: [deployment]
---

# Goal

Build customer and equipment management end to end: the backend on the real database, the pages, and their proof.

## Strategy

[Guided](../method/strategy/guided.md): verification is delayed (when asked, and before a release); the testing baseline is not advisory.

## Targets

The architecture's Targets ([overview](../specs/architecture/overview.md)), kept by the Guided Strategy, as of 2026-10-08:

- business-requirements, architecture, application-design, api-design, ui-design, persistence-design
- api, persistence, server, web-ui
- testing, evidence, documentation
- dev-setup, run-app

Left out: deployment (no deployment in this Goal, agreed 2026-10-08).
```

- `strategy`: the id of a Strategy in `method/strategy/` (`prototype`, `guided`, `controlled`).
- `scope`: `whole` (the whole application, the default), or the capabilities the Goal covers (`capabilities: [...]`, by their folder names). Everything outside them is out of this Goal's scope: not built, not counted, and shown as such, never as missed.
- `targets`: the Targets the Goal is held to, by id, or `pending` while the architecture is not chosen yet. The *Targets* section says the same for people, with the date it was settled and any architecture Target left out and why. Which of them are due now is the stage's ([Current Work](current-work.md)), not the Goal's.
- `leftOut`: the architecture's Targets this Goal deliberately does not take, each with its reason in the *Targets* section. They stay on the [Evidence Package](../evidence/evidence-package.md), named *left out by the Goal, not part of this strategy*. A Target the Strategy and architecture give that is neither in `targets` nor in `leftOut` makes the Goal out of step.

Tools read the Goal's `targets`. Without them (a Goal from before this rule, or `pending`), they derive the Targets from the Strategy and the architecture, and the Evidence page says the Goal does not record them.

## Keeping the Goal in step

The Goal is written before the architecture exists, so its Targets start `pending`, and either of the things it is built from can change after it is written. **The agent reviews `work/goal.md` whenever the Strategy or the architecture changes**, and before telling the user a Goal is achieved:

- **The architecture is settled** (the Architecture stage completes) or changes (another stack, a Target added to or removed from the overview's `targets`): propose the Goal's Targets anew from the Strategy's logic, and record them once the user agrees.
- **The Strategy changes** (for example, Prototype to Guided): update `strategy`, the *Strategy* section, and the Targets the new Strategy keeps ([Strategy](strategy.md#which-targets-how-rigorously)).
- **The scope changes**: update `scope`, and say so in the text.

The agent never changes the Goal's Targets silently: it says what changed and why, and the user agrees, as for any change to the Goal. A Goal whose Targets no longer match its Strategy and architecture is shown as out of step on the Evidence page until it is reviewed.

Within the Goal's scope, [Current Work](current-work.md) records the stage the work has reached and anything deliberately deferred.
