---
type: concept-type
title: Use Case
description: A behavioral specification describing how an actor or external trigger achieves a meaningful goal.
icon: 🎯
---

# Use Case

A Use Case describes how an actor or external trigger uses the system to achieve a meaningful goal. Its rules and checks are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.

## Location

One file per use case: `specs/requirements/use-cases/<use-case>.md`, or under its capability (`specs/requirements/capabilities/<capability>/use-cases/`) when the application is organized by capability. Its behavior is a `usecase` block in the [Markdown DSL](../../markdown-dsl.md).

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
- Aspects
- Design Semantics

## Relationships

- It invokes declared [Entity](entity.md) operations; the [Business Rules](business-rule.md) that govern them stay owned by those concepts, not repeated in the flow. Invoked Entity Operations lists them one entity per line, as a link to the entity, a dash, and its operations (`— Approve, Reject`), naming each operation as the entity declares it (a parenthesis adds a note); the Workbench reads this list to walk the use case against live data.
- Its actors are [Roles](role.md).
- Its realization (pages, API contracts, data) is in Design; its behavior is drawn by the [Use-Case Behavior Diagram](use-case-behavior-diagram.md).
