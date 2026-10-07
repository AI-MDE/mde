---
type: feature
id: design-in-catalog-terms
title: Design in catalog terms
origin: mde
impacts:
  - application-design
  - persistence-design
default: n/a
---

# Design in catalog terms

## Purpose

Design is technical and exact: stated in the application's own vocabulary, the [Design Catalog](../../metamodel/design/design-catalog.md), where each term is defined once with what it means and how the application realizes it, and applied by name in each [Capability Design](../../metamodel/design/capability-design.md).

## Applicability

Applies to every application design: entity and operation realization, aspects, storage, and the application-wide semantics (paging, errors, access, naming).

## Impact on application-design

- Write the catalog as you design: start it with the first design work, add a term the first time a design needs one, and reuse it from then on. Adopt the Method's [aspects](../../metamodel/aspects.json) by name, with this application's realization, rather than inventing a synonym.
- State design only in catalog terms. A sentence of design prose that is not a term's meaning is either a term to add, or a design decision with its rationale in `specs/design/design-decisions.md`.
- Write nothing that is absent: no term means the default, or none. A default is in the catalog's `defaults`, never repeated in a design.
- State a fact once, at its source: a cascade in the entity's Relationships, a business rule in the requirements, who may do what in the [Authorization](../../metamodel/design/authorization.md). The design only realizes them.
- One term per meaning: two names for one meaning, or one name for two, is a defect.

## Impact on persistence-design

- An entity's storage follows from the catalog: its naming convention (an `app` term), the columns its applied terms add, and the capability design's `storage` only where a name differs.

## Verify

- Does every capability design apply only terms the catalog defines, each to what it applies to and with only its options, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?

## Audit

- Is there no design prose left outside the catalog's meanings and the design decisions, and no term defined twice under two names?
