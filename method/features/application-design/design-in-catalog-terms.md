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

Design is technical, brief, and stated once: the reusable [Features](../../metamodel/feature.md) an entity or operation applies, recorded in the application's [Design Catalog](../../metamodel/design/design-catalog.md) with the realization chosen and applied by id in each [Capability Design](../../metamodel/design/capability-design.md), the complete design in JSON (see [Complete design in JSON](complete-design-json.md)).

## Applicability

Applies to every application design: entity and operation realization (Features, and each operation's own design in its Capability Design), the optional Features the requirements apply, storage, and the application-wide semantics (paging, errors, access, naming).

## Impact on application-design

- Write the catalog as you design: start it with the first design work, add a Feature the first time a design applies it, and reuse it from then on. Use the Method's [optional Features](../../optional-features/index.md) by id, with this application's realization, rather than inventing a synonym; define an application Feature only when none fits.
- Apply a Feature for a reusable behavior with promises worth proving on each object that applies it; the design vocabulary (`sets`, `delegates`, `locks`… for operations; `unique`, `index`, `check`, `label` for entities) for how an operation is composed. Never invent a Feature to hold one operation's own design.
- An operation's own design (its inputs and outputs, what it records, the operations it calls, what it locks, the rules it enforces, how it fails) is its entry in the `operations` of its [Capability Design](../../metamodel/design/capability-design.md). A choice that needs a reason gets one `why` line there; a choice across the application is an architecture decision.
- What every operation does the same way (one transaction, inputs checked against the model, the standard errors) is the architecture's, stated once: neither a Feature applied to each operation nor a default.
- For Features, write nothing that is absent: no Feature means the default, or none. A default (for the application or every entity) is in the catalog's `defaults`, never repeated in a design. Everything else about an entity, operation, use case, or page is stated in full ([Complete design in JSON](complete-design-json.md)).
- Business meaning is stated once, at its source: a cascade in the entity's Relationships, a business rule in the requirements, who may do what in the [Authorization](../../metamodel/design/authorization.md). The design realizes them (the `onDelete` of a relationship, the `enforces` of an operation), linked by `realizes`, never reworded.
- One Feature per meaning: two ids for one meaning, or one id for two, is a defect.
- Realize every optional Feature the requirements apply to an entity, by the capability design or a default; never apply one whose `appliedIn` is `[requirements]` that the requirements did not ask for.

## Impact on persistence-design

- An entity's storage is stated in full in its capability design (table, each attribute's column and type, relationships with their foreign-key columns, the `extra` columns its Features add), named by the catalog's naming convention (`storage-naming`: a column per attribute, and a `<referenced entity>_id` per to-one relationship).

## Verify

- `designs-use-catalog` [application-design · check] Does every capability design apply only known Features and design vocabulary, each to what it applies to, with only its options, and only where its `appliedIn` allows, on entities and operations the requirements declare, delegating only to real operations (`mde verify`, Design row)?
  ```check
  Then the design catalog must exist when capability designs do, and use no retired form
  And every Feature of the design catalog must say what it means, how it is realized, and what it applies to
  And every default of the design catalog must be a Feature of the catalog that applies to its kind, and none to every operation
  And every `capability-design` must name the capability of its folder
  And every Feature and design word a capability design applies must exist, apply where it is applied, and take only its options
  And every designed `operation` must delegate only to real operations, and every column a design names must store an attribute
  ```

## Audit

- Is every Feature a reusable behavior (none invented to hold one operation's design, none applied to every operation for what the architecture already says), is each operation's own design its entry in the Capability Design's `operations`, and is no Feature defined twice under two ids?
