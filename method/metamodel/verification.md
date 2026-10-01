---
type: concept-type
title: Verification
description: Determines whether requirements and design are complete, consistent, and executable.
icon: ✅
---

# Verification

Verification determines whether the requirements and design are complete, consistent, and executable enough to realize the intended business behavior.

Verification does not add design semantics merely to make generation convenient. When verification discovers missing information, update the requirement or design artifact that owns that information.

## Rule Verification

A business rule is verified against representative application data, preferably project seed data.

The rule prototype must:

- start from business objects and a proposed change or operation;
- navigate declared model relationships to obtain related records;
- filter, aggregate, or derive the values required by the rule;
- evaluate the business rule;
- return an observable business result.

Do not verify a rule by passing precomputed totals, hand-selected related records, or other rule-ready values when those values are expected to be derived from the model.

Scenarios should cover applicable normal, rejection, boundary, historical/inactive, and exception cases.

If the model cannot supply information required by the rule, verification has discovered a model/design gap.

## Use-Case Verification

A use case is complete when it can be performed end-to-end from the specifications.

For each use case verify:

1. The authorized actor can initiate it.
2. Required business objects can be identified or selected.
3. Required attributes can be supplied or derived.
4. Necessary relationships can be traversed.
5. Required entity operations exist.
6. Applicable business rules can execute against the model.
7. The intended state change or outcome can be represented.
8. The designed page/action/navigation path can carry out the interaction when UI is involved.
9. Success and expected failure outcomes are observable.

Role requirements define actor responsibilities and permission expectations. Governed entity operations declare the permissions they enforce; state- or relationship-dependent authorization belongs to the owning business rules. Link these declarations and verify their consistency rather than duplicating policy in roles, use cases, or pages. Business behavior remains owned by entities, operations, and rules. Presentation remains owned by design. Verification tests their completeness together.

## Gap Handling

A failed verification is diagnostic:

```text
Verification gap
    ↓
Identify owning concept
    ↓
Refine Requirement or Design
    ↓
Repeat verification
```

Do not solve a verification gap by duplicating semantics into another artifact.
