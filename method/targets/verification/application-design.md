---
type: verification-view
title: Verification — application-design
---

# Verification — application-design — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the application-design target: these check blocks live
     HERE and nowhere else. targets/design\application-design.md holds the
     generation behavior; targets/audit/application-design.md holds the audit concerns. -->

### Optional Feature realization  `[feature: application-design-aspect-realization]`

- `application-design-aspect-realization/features-known` [application-design · check] Is every optional Feature applied, in the requirements, a capability design, or a catalog default, a Feature of the Method or of the application's catalog, by its current name (`mde verify`, Features row)?
  ```check
  Then every applied Feature must be an optional Feature of the Method or one the catalog defines, by its current name
  ```
- `application-design-aspect-realization/features-allowed` [application-design · check] Does every applied Feature apply to the kind of object it is applied to, and is it applied where its `appliedIn` allows (`mde verify`, Features row)?
  ```check
  Then every applied Feature must apply to what it is applied to, and be applied where it may be
  ```
- `application-design-aspect-realization/features-realized` [application-design · check] Is every Feature the requirements apply to an entity realized by its capability design or a catalog default (`mde verify`, Features row)?
  ```check
  Then every Feature the requirements apply to an entity must be realized by its capability design or a catalog default
  ```
- `application-design-aspect-realization/features-current-forms` [application-design · check] Do the requirements and the tests use no retired form (the `## Aspects` section or column, `@term:` and `@check:` tags) (`mde verify`, Features row)?
  ```check
  Then the requirements and the tests must use no retired form of a Feature
  ```
- `application-design-aspect-realization/features-proven` [application-design · check] With a backend: is every promise of every applied Feature proven on its object by a passing scenario tagged `@feature:<id>/<promise>` that performs one of the object's operations (`mde verify`, Features row)?
  ```check
  Given the application has a backend
  Then every promise of every applied Feature must be proven on its object by a passing scenario
  ```
- `application-design-aspect-realization/features-marked` [application-design · lint] When the architecture declares an invocation convention, does each entity's implementation mark a call for each Feature it applies, and none it does not?

### Complete design in JSON  `[feature: complete-design-json]`

- `complete-design-json/design-valid` [application-design · check] Is each capability's `design.json` valid against `capability-design.schema.json`?
  ```check
  Then every `capability-design` must be valid against its schema
  ```
- `complete-design-json/design-complete` [application-design · check] Does each capability's design hold every entity, attribute, relationship, operation, business rule, and use case its requirements declare, and nothing they do not?
  ```check
  Then every `entity` of the requirements must be designed, and nothing else
  And every `attribute` of the requirements must be designed, and nothing else
  And every `relationship` of the requirements must be designed, and nothing else
  And every `operation` of the requirements must be designed, and nothing else
  And every `rule` of the requirements must be designed, and nothing else
  And every `use-case` of the requirements must be designed, and nothing else
  ```
- `complete-design-json/design-meaning` [application-design · check] Does the design carry the requirements' meaning: each attribute's business type and values, each rule's name, evaluated on a designed entity?
  ```check
  Then every designed `attribute` must carry its requirement's business type and values
  And every designed `rule` must carry its requirement's name, and be evaluated on a designed entity
  ```
- `complete-design-json/design-contributed` [application-design · check] Is every concept a capability's Features contribute designed in it as the Feature defines it (its attributes, operations and events; `provider` naming the Feature at the Method's version), with nothing added that neither the Feature nor the capability's `### Extends` declares, and no contributed entity a capability does not apply?
  ```check
  Then every concept a capability's Features contribute must be designed in it, as the Feature defines it
  ```
- `complete-design-json/design-realizes` [application-design · check] Does every `realizes` point to an existing requirement file, or an existing page-set anchor for a page, and every rule an operation `enforces` to a designed rule?
  ```check
  Then every `realizes` must point to an existing requirement
  ```
- `complete-design-json/design-labels-states` [application-design · check] Does each entity's `label` realize the requirement's Display label, and its `states` the requirement's states and transitions?
  ```check
  Then every `entity` must realize its `display-label` as its `label`
  And every `entity` must realize its states and transitions as its `states`
  ```
- `complete-design-json/design-use-cases` [application-design · check] Do each use case's `actors` and `operations` match the use case's actors and invoked operations, and is the Authorization the one they derive (`mde verify`, Use cases row)?
  ```check
  Then every designed `use-case` must have the actors and invoked operations of its requirement
  And the `authorization` must be the one the use cases derive
  ```

### Design in Features  `[feature: design-in-catalog-terms]`

- `design-in-catalog-terms/designs-use-catalog` [application-design · check] Does every capability design apply only known Features and design vocabulary, each to what it applies to, with only its options, and only where its `appliedIn` allows, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?
  ```check
  Then the design catalog must exist when capability designs do, and use no retired form
  And every Feature of the design catalog must say what it means, how it is realized, and what it applies to
  And every default of the design catalog must be a Feature of the catalog that applies to its kind, and none to every operation
  And every `capability-design` must name the capability of its folder
  And every Feature and design word a capability design applies must exist, apply where it is applied, and take only its options
  And every designed `operation` must delegate only to real operations, and every column a design names must store an attribute
  ```

### Engineering for reuse  `[feature: engineering-for-reuse]`

- `engineering-for-reuse/model-declared-once` [application-design · lint] Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?

### Executable workflow (preview)  `[feature: executable-workflow]`

- `executable-workflow/processes-realize-workflows` [application-design · check] Is every executable workflow realized by a process in its capability's design, its file there?
  ```check
  Given the application has executable workflows
  Then every executable `workflow` must be realized by a designed process
  ```
- `executable-workflow/processes-deploy` [application-design · check] Does every designed process parse as BPMN, with one executable process and a version?
  ```check
  Given the application has designed processes
  Then every designed process must deploy
  ```
- `executable-workflow/processes-match-workflows` [application-design · check] Does every process realize its workflow: an element for each step and wait, of its kind, named as it is, and an end event for each outcome?
  ```check
  Given the application has designed processes
  Then every designed process must realize its workflow's steps, waits, and outcomes
  ```
- `executable-workflow/processes-reference-design` [application-design · check] Does every process name only declared roles, operations, and events, and use no scripts?
  ```check
  Given the application has designed processes
  Then every designed process must name only declared roles, operations, and events
  ```
- `executable-workflow/processes-complete` [application-design · check] Is every element reached from the start, does every path end, and has every exclusive gateway with several ways out a default?
  ```check
  Given the application has designed processes
  Then every designed process must be complete
  ```
- `executable-workflow/processes-wired` [application-design · check] Is every process started, advanced, and woken by the design's subscriptions?
  ```check
  Given the application has designed processes
  Then every designed process must be wired to the design's subscriptions
  ```

### OKF compliance  `[feature: okf-compliance]`

- `okf-compliance/okf-design` [application-design · check] Is every design Spec as the OKF profile requires, its links resolving (`mde verify`, OKF compliance row)?
  ```check
  Then every `design` Spec must be as the OKF profile requires
  ```
