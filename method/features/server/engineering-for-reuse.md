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

- Declare each entity's model once, in the code, in the stack's own terms: its attributes and types, relationships, states and transitions, and storage names, as typed code (a C# entity class and its EF configuration, a Rust struct and its entity), written or generated from its spec and its capability design. Validation, DTOs, query column lists, and API types use it; never restate an entity's fields elsewhere in the code. This code is the model's one declaration in the application, not a restatement of the design: the design is where it comes from.
- The Specs are not a runtime input. Except on the MDE runtime, whose purpose is to execute the design, the application never reads `specs/` while it runs, nor a copy of it shipped with the binaries: a model loaded from the design's JSON, with records as string-keyed dictionaries, is a second MDE runtime, written again in the application.
- Serve the common path generically, once: listing with paging and scope, reading, creating, patching, deleting, transitions, error mapping, and authorization, driven by the model and the Features the design applies. Generic means over the typed model (a repository or service generic in the entity type, base classes, per-operation hooks), not over untyped records. Per-entity code is only a business rule, a decision, or a justified override through a clean per-operation hook.
- Type the boundaries: each operation's request and response is a type in the stack's terms (a C# record, a Rust struct with serde), generated from the operation's inputs and outputs in the design. Routes, services, and the generic path take and return these types, never untyped JSON, and the API contract (OpenAPI) is produced from them by the stack's own tooling.
- Put behavior on the domain types: a rule or transition that concerns one entity is a method of that entity, written by hand beside its generated declaration (a C# partial class, a Rust `impl` block in its own file), so the generator owns the fields and the developer the behavior; a rule spanning entities is its own small named unit (a class or module named for the rule). A service loads, calls the domain, and stores; it holds no rule logic inline. Both are unit-tested without the database.
- Write idiomatic code: generated and hand-written code alike follows the stack's conventions, so a developer who knows the stack but not MDE can read and change it.
- Build on mature libraries for routing, injection, SQL, and validation; write only the thin layer that maps the application's model and Features onto them.
- Never copy a working pattern into another file: extract it, or use the Feature that names it.
- Implement each [Feature](../../metamodel/feature.md) the code keeps once, build or optional, where the stack does not provide it (its `features:`): in one shared component that every object applying it calls, or, for a Feature that is a rule of the code rather than a mechanism, as a convention its Check enforces; the architecture says where they live. Look for the one that already exists before writing any mechanism; a second implementation of a Feature is a defect. Where it lives is the code's, never written into the Specs.

## Impact on persistence

- Storage names come from the model (the catalog's naming convention and the design's overrides); no repository restates a table or column name the model already gives.

## Impact on application-design

- An application Feature (one the Method does not have) is described for people: its `description` says, in plain words, what it gives, so a designer or reviewer understands a design without reading code. A Method Feature's description is the Method's.
- Prove each applied Feature's promises on each object that applies it: a scenario tagged `@feature:<id>/<promise>`, with the operation it performs, exercises what the promise says, through the API or, for a structural Feature, against the migrated test database, and passes. A Feature with a promise unproven on an object that applies it is not done there, whatever the code says.

## Verify

- `features-implemented-once` [server · lint] Is every Feature the application applies implemented once, with no second implementation, and duplicated code below the threshold (`mde verify`, Reuse row)? That each promise is proven on each object that applies it is [Optional Feature realization](../application-design/aspect-realization.md)'s.
  ```check
  Given the application has backend source
  ```
- `model-declared-once` [application-design · lint] Is each entity's model declared once, as typed code in the stack's terms, and is duplicated code below the threshold the Reuse row reports?
- `no-runtime-specs` [server · lint] Outside the MDE runtime, does the application's source never read `specs/` (or a copy of the design shipped with it) at runtime, and hold no records as untyped dictionaries where the model gives a type?
- `typed-boundaries` [server · lint] Does every route and service take and return the typed request and response of its operation, never an untyped JSON body, with the API contract produced from those types?
- `rules-in-domain` [server · lint] Is every business rule a method of the entity it concerns or a named unit of its own, unit-tested without the database, and none written inline in a service?
