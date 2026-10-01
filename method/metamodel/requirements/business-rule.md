---
type: concept-type
title: Business Rule
description: A durable constraint, derivation, authorization, eligibility condition, or policy governing business behavior.
icon: ⚖️
---

# Business Rule

A Business Rule is a durable business constraint, derivation, authorization, eligibility condition, or policy.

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

Rules are Requirements knowledge. Define business meaning precisely enough to implement and test without prescribing an implementation algorithm. Implementation and enforcement mechanisms belong in Design.

## Guidance

- Identify rules governing operations, events, lifecycle transitions, relationships, and derived values. A rule is valid even without a user-facing use case.
- Associate each rule with its owning concepts and the contexts where it is enforced. Use cases invoke governed operations; they do not repeat rule logic.
- For quantified policies, state amounts, periods, aggregation, thresholds, cardinality, and remaining or fulfilled quantities precisely. Examples clarify a policy but do not settle an open business decision.
- Provide satisfying, violating, and boundary scenarios where applicable, including who may grant an exception.
- Rule algorithms, execution context, and enforcement technique belong in Design Semantics.

## Checks

- Is the policy specific and non-circular, with a real business basis?
- Are inputs, conditions, results, violations, and exceptions explicit?
- Is each rule connected to its owning concepts and its actual enforcement context?
- Do success, failure, and boundary scenarios demonstrate its meaning?
- Are unresolved policy and unsupported realization visible?
