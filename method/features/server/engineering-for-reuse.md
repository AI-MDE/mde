---
type: feature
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

The application's code grows with what is specific to the business, not with the number of entities. The model is declared once, every design term is implemented once, and a generic path serves every entity, so there is little per-entity code to write, review, or support. The AI writes the code; this discipline is what keeps it small.

## Applicability

Applies to the application's server and persistence code, whatever the stack. The rationale, and the shape for NestJS, are in MDE's own documentation (`docs/engineering-for-reuse.md`).

## Impact on server

- Declare each entity's model once: its attributes and types, relationships, states and transitions, and storage names, derived from its spec and its capability design. Validation, DTOs, query column lists, and API types use it; never restate an entity's fields elsewhere.
- Serve the common path generically, once: listing with paging and scope, reading, creating, patching, deleting, transitions, error mapping, and authorization, driven by the model and the design's terms. Per-entity code is only a guard rule, a decision, or a justified override through a clean per-operation hook.
- Build on mature libraries for routing, injection, SQL, and validation; write only the thin layer that maps the application's model and terms onto them.
- Never copy a working pattern into another file: extract it, or use the term that names it.

## Impact on persistence

- Storage names come from the model (the catalog's naming convention and the design's overrides); no repository restates a table or column name the model already gives.

## Impact on application-design

- Implement each [Design Catalog](../../metamodel/design/design-catalog.md) term once, and record the component in the term's `implementedBy`. The first design that applies a term causes its implementation; every later one reuses it. Look up `implementedBy` before writing any mechanism; a second implementation of a term is a defect.
- Describe each term for people: its `description` says, in plain words, what it gives, so a designer or reviewer understands a design without reading code.
- Verify each applied term: at least one scenario tagged `@term:<id>` exercises what its `means` says, through the API or, for a structural term, against the migrated test database, and passes. A term whose verification fails, or that has none, is not done, whatever its `implementedBy` says.

## Verify

- Does every term a built capability applies have a description, an `implementedBy` that exists, and a passing scenario tagged `@term:<id>` (`mde verify`, Terms row)? Does no term have a second implementation?
- Is each entity's model declared once, and is duplicated code below the threshold the Reuse row reports?
