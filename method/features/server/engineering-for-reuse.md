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

Applies to the application's server and persistence code, whatever the stack. The rationale, and the shape for NestJS, are in MDE's own documentation (`docs/engineering-for-reuse.md`).

## Impact on server

- Declare each entity's model once: its attributes and types, relationships, states and transitions, and storage names, derived from its spec and its capability design. Validation, DTOs, query column lists, and API types use it; never restate an entity's fields elsewhere.
- Serve the common path generically, once: listing with paging and scope, reading, creating, patching, deleting, transitions, error mapping, and authorization, driven by the model and the Features the design applies. Per-entity code is only a guard rule, a decision, or a justified override through a clean per-operation hook.
- Build on mature libraries for routing, injection, SQL, and validation; write only the thin layer that maps the application's model and Features onto them.
- Never copy a working pattern into another file: extract it, or use the Feature that names it.

## Impact on persistence

- Storage names come from the model (the catalog's naming convention and the design's overrides); no repository restates a table or column name the model already gives.

## Impact on application-design

- Implement each [Feature](../../metamodel/feature.md) the application applies once, and record the component in its [Design Catalog](../../metamodel/design/design-catalog.md) entry's `implementedBy`. The first design that applies a Feature causes its implementation; every later one reuses it. Look up `implementedBy` before writing any mechanism; a second implementation of a Feature is a defect.
- An application Feature (one the Method does not have) is described for people: its `description` says, in plain words, what it gives, so a designer or reviewer understands a design without reading code. A Method Feature's description is the Method's.
- Prove each applied Feature's promises on each object that applies it: a scenario tagged `@feature:<id>/<promise>`, with the operation it performs, exercises what the promise says, through the API or, for a structural Feature, against the migrated test database, and passes. A Feature with a promise unproven on an object that applies it is not done there, whatever its `implementedBy` says.

## Verify

- `terms-implemented-once` Does every Feature a built capability applies have an `implementedBy` that exists, and every promise a passing scenario tagged `@feature:<id>/<promise>` on each object that applies it (`mde verify`, Features row)? Does no Feature have a second implementation?
- `model-declared-once` Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?
