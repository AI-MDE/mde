---
type: feature
id: use-case-catalogue
title: Use-case specifications
origin: mde
impacts:
  - business-requirements
default: n/a
---

# Use-case specifications

## Purpose

Describe meaningful actor or event goals and the interactions that achieve them, using one owning specification per use case.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.

## Impact on business-requirements

Use the current Use Case meta-model: Goal, Actors, Trigger, Preconditions, Input, Context, Flow, Alternatives/Conditions, Outcome, Output, Postconditions, invoked operations, related pages/use cases and Design Semantics as applicable.

Steps express business interactions and system responsibilities, not only pages or internal function calls. Identify who acts, what is requested, relevant context, the operation actually invoked and its outcome. Distinguish the initiating trigger from later decisions. Record alternate, rejected, cancelled and waiting outcomes where they matter; do not collapse a durable handoff or wait into an immediate function call.

Use cases invoke declared entity operations and preserve their authorization, rule and lifecycle meaning. They orchestrate behavior rather than duplicate business rules or invent permissions. Connect successive interactions through compatible postconditions and preconditions. Name acceptance conditions from business situations and expected results without requiring a particular embedded executable DSL. Keep missing policy and interpretation questions in Work.

## Checks

- Does each use case have a meaningful goal, valid actors/trigger and observable outcome?
- Are entry conditions, normal flow, branches, waits and handoffs coherent?
- Do invoked operations exist and preserve rule/authorization/state meaning?
- Are acceptance situations and expected outcomes precise enough to verify?
- Does the specification follow the current meta-model without an invented parser requirement?
