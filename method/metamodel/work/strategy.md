---
type: concept-type
title: Strategy
description: Reusable guidance describing how a goal or declared behavior should be approached.
icon: 🧭
---

# Strategy

Strategy is the behavioral realization of concerns declared by the model. It guides how an AI, human, or supporting tool approaches a Goal and Current Work.

The Method has one Strategy, in [`strategy/`](../../strategy/README.md): a core page and one file per stage. A project records only its rigor, `soft` or `strong`, in `work/current/README.md`.

Strategy may define activities, controls, gates, dependencies, warnings, review expectations, verification rigor, release conditions, and waiver behavior.

Strategy does not define the knowledge types it operates on. It uses the applicable model.

**Architecture constrains behavior; Strategy guides behavior.**

Strategy may discover or refine Architecture, but must not silently override an established architectural decision.
