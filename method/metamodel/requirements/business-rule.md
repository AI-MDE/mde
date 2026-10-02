---
type: concept-type
title: Business Rule
description: A durable constraint, derivation, authorization, eligibility condition, or policy governing business behavior.
icon: ⚖️
---

# Business Rule

A Business Rule is a durable business constraint, derivation, authorization, eligibility condition, or policy. It is Requirements knowledge: its business meaning, not how it is enforced. Its rules and checks are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.

## Location

One file per rule: `specs/requirements/rules/<rule>.md`, or under its capability (`specs/requirements/capabilities/<capability>/business-rules/`) when the application is organized by capability.

## Structure

- Statement
- Kind
- Applies To
- Inputs
- Condition
- Constraint / Result
- Violation Outcome
- Exceptions
- Rationale / Business Basis
- Related Entities
- Related Use Cases
- Scenarios
- Design Semantics
- Standalone Prototype
- Verification Intent

## Relationships

- It governs operations, events, lifecycle transitions, relationships, or derived values of the [Entities](entity.md) it applies to.
- Use cases invoke the operations it governs; they do not repeat it.
- Its algorithm, execution context, and enforcement technique are its Design Semantics.
