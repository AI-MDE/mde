---
type: feature
kind: build
id: application-design-aspect-realization
title: Optional Feature realization
origin: mde
impacts:
  - application-design
---

# Optional Feature realization

## Purpose

The rules of the application-design Target for realizing [optional Features](../../metamodel/shared/feature.md): those the requirements apply, and those the design chooses itself.

## Impact on application-design

The requirements may apply an optional Feature, with its options; the design says how the chosen runtime or stack realizes it. The Method's [catalog](../../optional-features/index.md) defines each Feature's meaning, parameters, known realizations and promises; it does not promise that every Feature has an implementation. For each optional Feature in scope, record in the application's [catalog](../../metamodel/design/model/design-catalog.md) the realization chosen and the one component that implements it, and identify:

- the requirement and the concepts or operations it applies to;
- the implementation mechanism and its owning component, including how the application reaches it;
- configuration and defaults, required model or storage contributions (`adds`), and where it is invoked in the operations;
- API and UI behavior, authorization, failure handling, and its stated constraints with the operation and with other Features (*Before*, *After*, *Atomic*, *After commit*);
- the scenarios that prove each of its promises, once, on an object that applies it (the shared implementation is what they prove).

A design may apply an optional Feature the requirements did not ask for, as a technical choice, when its `appliedIn` includes `design`; that is recorded in the capability design, not in the requirements. Reference an existing shared implementation rather than duplicating it per entity. Check actual support in the selected runtime or stack: a catalog entry or a checkbox is not support. Where support is missing, specify the reusable capability or application implementation needed. Known gaps and evidence of support are tracked in Work. A design for future implementation is not evidence that the Feature works.

When the stack's Architecture declares an invocation convention (where an entity's implementation lives, and how a Feature call is marked), follow it; `mde verify` checks it ([Architecture](../../metamodel/architecture/README.md)).

## Verify

- `features-known` [application-design · check] Is every optional Feature applied, in the requirements, a capability design, or a catalog default, a Feature of the Method or of the application's catalog, by its current name (`mde verify`, Features row)?
  ```check
  Then every applied Feature must be an optional Feature of the Method or one the catalog defines, by its current name
  ```
- `features-allowed` [application-design · check] Does every applied Feature apply to the kind of object it is applied to, and is it applied where its `appliedIn` allows (`mde verify`, Features row)?
  ```check
  Then every applied Feature must apply to what it is applied to, and be applied where it may be
  ```
- `features-realized` [application-design · check] Is every Feature the requirements apply to an entity realized by its capability design or a catalog default (`mde verify`, Features row)?
  ```check
  Then every Feature the requirements apply to an entity must be realized by its capability design or a catalog default
  ```
- `features-current-forms` [application-design · check] Do the requirements and the tests use no retired form (the `## Aspects` section or column, `@term:` and `@check:` tags) (`mde verify`, Features row)?
  ```check
  Then the requirements and the tests must use no retired form of a Feature
  ```
- `features-proven` [application-design · check] With a backend: is every promise of every applied Feature proven by a passing scenario tagged `@feature:<id>/<promise>` that performs an operation of an object applying it (`mde verify`, Features row)?
  ```check
  Given the application has a backend
  Then every promise of every applied Feature must be proven by a passing scenario
  ```
- `features-marked` [application-design · lint] When the architecture declares an invocation convention, does each entity's implementation mark a call for each Feature it applies, and none it does not?

## Audit

- Does the design cover the scoped normal, alternate, and failure behavior?
- For each applied optional Feature: is the realization recorded, and is its support in the stack checked rather than assumed?
- Is each capability design index a thin set of references rather than a copy of the detail?
