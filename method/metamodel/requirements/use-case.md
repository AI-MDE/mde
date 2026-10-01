---
type: concept-type
title: Use Case
description: A behavioral specification describing how an actor or external trigger achieves a meaningful goal.
icon: 🎯
---

# Use Case

A Use Case describes how an actor or external trigger uses the system to achieve a meaningful goal.

Use one file per Use Case.

## Structure

- Goal
- Actors
- Trigger
- Preconditions
- Input
- Context
- Flow
- Alternatives / Conditions
- Outcome
- Output
- Postconditions
- Related Use Cases
- Invoked Entity Operations
- Related Pages
- Design Semantics

A Use Case orchestrates declared behavior. Business rules remain owned by their governing concepts rather than being duplicated in the flow.

## Guidance

- Steps express business interactions and system responsibilities, not only pages or internal function calls. Identify who acts, what is requested, the relevant context, the operation actually invoked, and its outcome.
- Distinguish the initiating trigger from later decisions. Record alternate, rejected, cancelled, and waiting outcomes where they matter; do not collapse a durable handoff or wait into an immediate function call.
- Invoke declared entity operations and preserve their authorization, rule, and lifecycle meaning. Do not duplicate business rules or invent permissions.
- Connect successive interactions through compatible postconditions and preconditions. State acceptance conditions as business situations with expected results.
- Every actor named participates explicitly: the primary actor initiates and has authority to pursue the goal; a supporting actor supplies information, decides, approves, confirms, receives, or is notified. When the outcome needs another actor's approval, state the handoff and the resulting intermediate state; do not call the outcome complete before that actor acts.
- Keep missing policy and interpretation questions in [Questions](../work/questions.md).

## Checks

- Does each use case have a meaningful goal, valid actors or trigger, and an observable outcome?
- Are entry conditions, normal flow, branches, waits, and handoffs coherent?
- Do invoked operations exist and preserve rule, authorization, and state meaning?
- Does every named actor participate, and is the primary actor's authority (or the required handoff) explicit?
- Are acceptance situations and expected outcomes precise enough to verify?
