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
| Specs | **how many**: the entities, use cases, pages, and applied Features in that scope (the *Want*) | the Specs |
| Implementation | **how many are done** (the *Have*), as `mde verify` measures it | the App area, measured into Evidence |

So the Goal and its Strategy set the foundation before the objects are known: for this scope, these kinds of things must exist and be proven (every use case walked in the browser, every write checked in the database, every applied Feature's promises proven). The Specs turn that into numbers as they are written; the implementation closes the gap. The [Evidence Package](../evidence/evidence-package.md#outline-want-and-have) shows exactly this: its boxes come from the Goal and Strategy, its Wants from the Specs, its Haves from `mde verify`.

## Structure

`work/goal.md`, its front matter stating the Strategy and the scope:

```markdown
---
type: goal
title: Customers and equipment, end to end
strategy: guided
scope:
  capabilities: [customer-equipment-management]
---

# Goal

Build customer and equipment management end to end: the backend on the real database, the pages, and their proof.
```

- `strategy`: the id of a Strategy in `method/strategy/` (`prototype`, `guided`, `controlled`).
- `scope`: `whole` (the whole application, the default), or the capabilities the Goal covers (`capabilities: [...]`, by their folder names). Everything outside them is out of this Goal's scope: not built, not counted, and shown as such, never as missed.

Within the Goal's scope, [Current Work](current-work.md) records the stage the work has reached and anything deliberately deferred.
