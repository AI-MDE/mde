---
type: verification-view
title: Verification — business-requirements
---

# Verification — business-requirements — COMPILED from features' `## Verify`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Verify and
     recompile. These are the Checks `mde verify` proves by script or test run; what needs
     judgment is in targets/audit/. This is the VERIFICATION PART of the business-requirements target: these check blocks live
     HERE and nowhere else. targets/requirements\business-requirements.md holds the
     generation behavior; targets/audit/business-requirements.md holds the audit concerns. -->

### Business Rule  `[feature: business-requirements-business-rule]`

- `business-requirements-business-rule/rule-ids` [business-requirements · check] Is every rule of its own file linked from an entity it governs, and every rule id used once (`mde verify`, Business rules row)?
  ```check
  Given the application has requirements
  Then every business rule file must be linked from an `entity`, and every rule id used once
  ```

### Capability  `[feature: business-requirements-capability]`

- `business-requirements-capability/overview-lists` [business-requirements · check] Does each capability's overview list the entities it uses (`## Entities`; `## ABEs` in an overview from before Method 0.7.0), its own first, and link each of its workflows (`mde verify`, Capabilities row)?
  ```check
  Given the application has requirements
  Then every `capability` must have its overview, listing its own entities first and linking its workflows
  ```

### Diagrams  `[feature: business-requirements-diagrams]`

- `business-requirements-diagrams/requirements-diagrams-delivered` [business-requirements · check] Are the diagrams the Method requires of the requirements (the conceptual data model, a logical data model per capability, the use-case diagram, a behavior diagram per use case, a state diagram per entity with business states) delivered, and every SVG rendered from DOT current (`mde verify`, Requirements diagrams row)?
  ```check
  Then every diagram the Method requires of the requirements must be delivered, and every rendered SVG current
  ```

### Domain  `[feature: business-requirements-domain]`

- `business-requirements-domain/domain-written` [business-requirements · check] Are the Domain's Purpose and Scope written, not left as "Not yet described" (`mde verify`, Domain row)?
  ```check
  Given the application has requirements
  Then the `domain` must have its Purpose and its Scope written
  ```
- `business-requirements-domain/links-resolve` [business-requirements · check] Does every link inside the requirements resolve (`mde verify`, Requirement links row)?
  ```check
  Given the application has requirements
  Then every link in the requirements must resolve
  ```

### Entity  `[feature: business-requirements-entity]`

- `business-requirements-entity/entity-model` [business-requirements · check] Does every entity have a business name and plural in its front matter, an attributes table with types of the Method, a business Name for every attribute, and a key, a Display label naming its attributes (not the bare id), its relationships as the table (Related, Role, Cardinality, Kind, Cascade) with valid values linking real entities, transitions only between its declared states, and an enum attribute holding those states spelled exactly as the States are, case included (`mde verify`, Entity model row)?
  ```check
  Given the application has requirements
  Then every `entity` must have typed attributes, each with a business name, a key, a `display-label` naming its attributes, its relationships as the table, and its states held by an enum attribute
  ```
- `business-requirements-entity/operations-used` [business-requirements · check] Is every operation that changes something invoked by some use case (`mde verify`, Operations used row)?
  ```check
  Given the application has requirements
  Then every `operation` that changes something must be invoked by some `use-case`
  ```

### Entity placement  `[feature: business-requirements-entity-placement]`

- `business-requirements-entity-placement/entity-placement` [business-requirements · check] Is every entity under its home capability (directly, or in an entity's folder that holds that entity's spec), and is every entity name unique (`mde verify`, Entity placement row)?
  ```check
  Given the application has requirements
  Then every `entity` must be under its capability, each folder there holding the spec of the entity it is named after, and every entity name used once
  ```

### Role  `[feature: business-requirements-role]`

- `business-requirements-role/roles` [business-requirements · check] Are roles kept only at the top level (`specs/requirements/roles/`), each the actor of some use case (`mde verify`, Roles row)?
  ```check
  Given the application has requirements
  Then every `role` must be at the top level, and the actor of some `use-case`
  ```

### Use Case  `[feature: business-requirements-use-case]`

- `business-requirements-use-case/use-case-references` [business-requirements · check] Does every use case name roles that exist as its actors, and invoke only operations its entities declare (`mde verify`, Use case references row)?
  ```check
  Given the application has requirements
  Then every `use-case` must name roles as its actors, and invoke only operations its entities declare
  ```
- `business-requirements-use-case/use-cases-real` [business-requirements · check] Does every use case name an actor and invoke more than one operation, each one its entity declares (`mde verify`, Use cases row)?
  ```check
  Then every `use-case` must name an actor and invoke more than one operation, each one its entity declares
  ```

### OKF compliance  `[feature: okf-compliance]`

- `okf-compliance/okf-requirements` [business-requirements · check] Is every requirement Spec as the OKF profile requires: front matter naming a concept type the Meta-model defines, the reserved files, semantic identifiers (`mde verify`, OKF compliance row)?
  ```check
  Then every `requirements` Spec must be as the OKF profile requires
  ```
