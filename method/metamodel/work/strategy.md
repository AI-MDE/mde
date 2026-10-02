---
type: concept-type
title: Strategy
description: Reusable guidance describing how a goal or declared behavior should be approached.
icon: 🧭
---

# Strategy

Strategy is the behavioral realization of concerns declared by the model. It guides how an AI, human, or supporting tool approaches a Goal and Current Work.

The Method offers a [Prototyping Strategy](../../strategy/prototype.md) and a [Guided Strategy](../../strategy/README.md) with stage pages. Current Work records the active Strategy and, for Guided, its rigor (`soft` or `strong`). A new Goal may select a different Strategy.

Strategy selects whether Targets are used, which outputs and checks are in scope, and the timing and rigor of verification and Evidence. It may define activities, controls, gates, dependencies, warnings, review expectations, release conditions, and waiver behavior.

Strategy does not define the knowledge types it operates on. It uses the applicable model.

**Architecture constrains behavior; Strategy guides behavior.**

Strategy may discover or refine Architecture, but must not silently override an established architectural decision.
