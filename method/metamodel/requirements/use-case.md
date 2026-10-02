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

## Business transaction

A use case expresses a real business objective, not a generic record operation. A structurally complete use case is still defective when its trigger disappears from the flow, or its outcome only says a record was created. For every non-trivial use case, work out:

- **Business condition** — the real situation that causes the transaction.
- **Objects involved, by role** — not a flat noun list:

  | Role | Meaning |
  |---|---|
  | Driving | Carries the business need and anchors the transaction |
  | Result | Created or changed to achieve the goal |
  | Supporting | Selected, consulted, or validated |
  | Impacted | Materially changed as a consequence (records, balances, totals, availability, lifecycle states) |

- **State change** — before, change, and after, for the driving, result, and impacted objects.
- **Outcome reconciliation** — how the business condition ends: resolved, partially resolved, deferred, rejected, or still open.

Trigger, preconditions, flow, alternatives, objects, and outcome tell one causally connected story.

- **Goal states a business result.** "Fulfil all or part of an approved staffing demand", not "Create a project assignment"; "Complete and acknowledge the employee's review", not "Change the review status". Record creation and status changes belong in the result.
- **Find the missing driving object.** When a trigger, rule, step, quantity, or outcome refers to something with identity, state, history, quantities, or lifecycle (a demand, request, application, case, order, claim, reservation), check whether the entity model is missing it. Do not force it into a result entity because that one is convenient to persist.
- **One trigger per use case.** Different triggers needing a different driving object, decision, goal, or outcome are separate use cases. Alternate flows vary the same transaction; they do not add a later lifecycle goal.
- **Quantified fulfilment.** Where a need is measured (staffing, orders, payments, capacity, inventory, budget, quotas), define the requested amount and unit, fulfilled and remaining amounts, whether fulfilment is partial or additive, whether several results may fulfil one need or one result several needs, the over-fulfilment policy, and reconciliation after cancellation or reversal.
- **Situations become test conditions.** State the important situations (completion, partial fulfilment, exceptions, cancellation, insufficient capacity, unauthorized participation) as conditions with one expected business result each: "the candidate has only 40% available against a 60% demand" → "a 40% assignment is created and the demand stays open for 20%". Concrete values, state tables, and API or UI mechanics belong to the use-case realization in Design, not here.

## Checks

- Does each use case have a meaningful goal, valid actors or trigger, and an observable outcome?
- Are entry conditions, normal flow, branches, waits, and handoffs coherent?
- Do invoked operations exist and preserve rule, authorization, and state meaning?
- Does every named actor participate, and is the primary actor's authority (or the required handoff) explicit?
- Are acceptance situations and expected outcomes precise enough to verify?
- Does the flow carry the triggering business condition through, and does the outcome resolve, reduce, defer, reject, or record it?
- Is the goal a business outcome rather than a record create, update, or status change?
- Is the driving object identified and carried through (or its absence justified, for an immediate event with no durable object), and are result, supporting, and impacted objects identified with their resulting states?
- Do durable concepts implied by needs, quantities, history, or lifecycle resolve to entities, or have a recorded reason not to?
- Where fulfilment is quantified, are requested, fulfilled, remaining, multiplicity, and reversal defined?
- Does each complex or quantified transaction state its important situations as test conditions that agree with the entities, lifecycle, and rules?
