---
type: feature
id: business-rule-catalogue
title: Business rule specifications
origin: mde
impacts:
  - business-requirements
default: n/a
---

# Business rule specifications

## Purpose

Capture business policy precisely enough to realize and verify it without inventing policy or prescribing implementation.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.


## Impact on business-requirements

Use the current Business Rule meta-model. Record Statement, Kind, Applies To, Inputs, Condition, Constraint/Result, Violation Outcome, Exceptions, Rationale/Business Basis, related concepts and verification intent as applicable.

Identify rules governing operations, events, lifecycle transitions, relationships and derived values; a rule is not invalid merely because it lacks a user-facing use case. Associate rules with their actual owning concepts and enforcement contexts. Use cases invoke governed operations rather than duplicate rule logic.

For quantified policies, state amounts, periods, aggregation, thresholds, cardinality and remaining/fulfilled quantities precisely. Examples clarify policy but do not settle unresolved business decisions. Provide satisfying, violating and boundary scenarios where applicable, including explicit exception authority. Rule algorithms, execution context and enforcement techniques belong in Design Semantics.

## Checks

- Is the policy specific and non-circular, with a real business basis?
- Are inputs, conditions, results, violations and exceptions explicit?
- Is each rule connected to its owning concepts and actual enforcement context?
- Can applicable success/failure/boundary scenarios demonstrate its meaning?
- Are unresolved policy and unsupported realization visible?
