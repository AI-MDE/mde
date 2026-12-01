---
type: feature
kind: build
id: engineering-for-reuse
title: Engineering for reuse
origin: mde
impacts:
  - server
  - persistence
  - application-design
default: n/a
---

# Engineering for reuse

## Purpose

The application's code grows with what is specific to the business, not with the number of entities. The model is declared once, every Feature is implemented once, and a generic path serves every entity, so there is little per-entity code to write, review, or support. The AI writes the code; this discipline is what keeps it small.

## Applicability

Applies to the application's server and persistence code, whatever the stack.

## Impact on server

- **The model is typed code, declared once**, in the stack's own terms (a C# entity and its EF configuration, a Rust struct and its entity): attributes and types, relationships, states and transitions, storage names. Validation, DTOs and queries use it; nothing restates its fields.
- **The Specs are not a runtime input.** Outside the MDE runtime, the application never reads `specs/` (or a copy of the design) while it runs, and never holds records as untyped dictionaries where the model gives a type: that would be a second MDE runtime, written again in the application.
- **Typed boundaries.** Each operation's request and response is a type, generated from its inputs and outputs in the design; routes and services take and return these types, and the API contract (OpenAPI) is produced from them.
- **Rules on the domain.** A rule or transition of one entity is a method of that entity (beside its generated declaration: a C# partial class, a Rust `impl` in its own file); a rule spanning entities is a small named unit. Services load, call the domain, and store. Each rule is unit-tested without the database.
- **Each Feature implemented once**, where the stack does not provide it: one shared implementation every object applying it calls, or, for a rule of the code, a convention its Check enforces; the architecture says where. A second implementation of a Feature is a defect, and so is a working pattern copied into another file.
- **Idiomatic code on mature libraries.** What a developer who knows the stack but not MDE can read and change; per-entity code only for a business rule, a decision, or a justified override.

## Impact on persistence

- Storage names come from the model; no repository restates a table or column name the model gives.

## Impact on application-design

- An application Feature (one the Method does not have) says in plain words, in its `description`, what it gives.
- Each applied Feature's promises are proven once, on its shared implementation, through an object that applies it: a scenario tagged `@feature:<id>/<promise>`, through the API or, for a structural Feature, against the migrated test database. One implementation, proven once, stands for every object that uses it.

## Verify

- `features-implemented-once` [server · lint] Is every Feature the application applies implemented once, with no second implementation, and duplicated code below the threshold (`mde verify`, Reuse row)? That each promise is proven is [Optional Feature realization](../application-design/aspect-realization.md)'s.
  ```check
  Given the application has backend source
  ```
- `model-declared-once` [application-design · lint] Is each entity's model declared once, as typed code in the stack's terms, and is duplicated code below the threshold the Reuse row reports?
- `no-runtime-specs` [server · ask] Outside the MDE runtime, does the application's source never read `specs/` (or a copy of the design shipped with it) at runtime, and hold no records as untyped dictionaries where the model gives a type?
- `typed-boundaries` [server · ask] Does every route and service take and return the typed request and response of its operation, never an untyped JSON body, with the API contract produced from those types?
- `rules-in-domain` [server · ask] Is every business rule a method of the entity it concerns or a named unit of its own, unit-tested without the database, and none written inline in a service?
