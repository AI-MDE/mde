---
type: feature
kind: build
id: design-in-catalog-terms
title: Design in Features
origin: mde
impacts:
  - application-design
  - persistence-design
default: n/a
---

# Design in Features

## Purpose

Design is technical and exact: stated as the [Features](../../metamodel/feature.md) each entity and operation applies, recorded in the application's [Design Catalog](../../metamodel/design/design-catalog.md) with the realization chosen and the component that implements it, plus the Method's design vocabulary, and applied by id in each [Capability Design](../../metamodel/design/capability-design.md).

## Applicability

Applies to every application design: entity and operation realization, the optional Features the requirements apply, storage, and the application-wide semantics (paging, errors, access, naming).

## Impact on application-design

- Write the catalog as you design: start it with the first design work, add a Feature the first time a design applies it, and reuse it from then on. Use the Method's [optional Features](../../optional-features/index.md) by id, with this application's realization, rather than inventing a synonym; define an application Feature only when none fits.
- State design only in Features and the design vocabulary (`guard`, `sets`, `delegates`… for operations; `unique`, `index`, `check`, `label` for entities). A sentence of design prose that is neither is either a Feature to add, or a design decision with its rationale in `specs/design/design-decisions.md`.
- Write nothing that is absent: no Feature means the default, or none. A default is in the catalog's `defaults`, never repeated in a design.
- State a fact once, at its source: a cascade in the entity's Relationships, a business rule in the requirements, who may do what in the [Authorization](../../metamodel/design/authorization.md). The design only realizes them.
- One Feature per meaning: two ids for one meaning, or one id for two, is a defect.
- Realize every optional Feature the requirements apply to an entity, by the capability design or a default; never apply one whose `appliedIn` is `[requirements]` that the requirements did not ask for.

## Impact on persistence-design

- An entity's storage follows from the catalog: its naming convention (`storage-naming`), the columns its applied Features add, and the capability design's `storage` only where a name differs.

## Verify

- `designs-use-catalog` Does every capability design apply only known Features and design vocabulary, each to what it applies to, with only its options, and only where its `appliedIn` allows, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?

## Audit

- Is there no design prose left outside the Features' meanings and the design decisions, and no Feature defined twice under two ids?
