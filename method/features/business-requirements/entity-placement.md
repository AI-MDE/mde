---
type: feature
kind: build
id: business-requirements-entity-placement
title: Entity placement
origin: mde
impacts:
  - business-requirements
  - prototype
---

# Entity placement

## Purpose

Place each entity under its home **capability**, and say which entities are parts of others by **composition** ([Entity, Location](../../metamodel/requirements/model/entity.md#location)). The capability groups entities; there is no other grouping concept. People and the AI reason about the main entities first (what is the business about, and how do they connect?) before going inside one. It replaces the ABE (Aggregate Business Entity), retired in Method 0.7.0.

## Impact on business-requirements

- **Find the main entities first.** For each capability, name its main business concepts: the things the business is about and a user starts from (a Service Request, a Customer, a Resource). Each is an entity under the capability that is its home (`capabilities/<capability>/<entity>.md`). Then add the entities that exist to describe or serve one of them (a Resource's Availability and Qualification) as its parts.
- **Parts are compositions.** An entity that belongs to another and has no life of its own is a row of its parent's Relationships table with Kind `composition`, and its Cascade (`delete: cascade`): deleting the parent deletes it, and it is edited inside the parent's profile page. A link to an entity with its own life is a `reference` or an `association`.
- **An entity's folder, when it has parts.** An entity with parts may have a folder named after it, holding its spec and its parts' specs (`capabilities/<capability>/<entity>/<entity>.md`). The folder only keeps them together. Its spec states the rules across its parts and its `## Levels`.
- **One home.** An entity lives under one capability, the one whose work it mostly serves. Another capability that uses it lists it in its overview's `## Entities` and links to it where it is; it never gets a copy. Entity names are unique across the application.
- **Levels of detail.** When an entity has more parts than every application needs, list in its `## Levels` which parts belong to `Standard` and to `Enterprise`; the rest is `Simple`. Specify and build only the parts at the level the Goal needs (Simple for a prototype), and list the others there for later.
- **Relationships as a table.** Every relationship is a row of the entity's Relationships table, with its Role, Cardinality, Kind, and Cascade ([Entity](../../metamodel/requirements/model/entity.md)).

## Impact on prototype

- Step 1 proposes the main entities before their parts: the Conceptual Data Model first (the main entities by capability and how they relate), then each capability's Logical Data Model. Step 2's primary entities are the main entities: those no composition makes another's part.

## Verify

- `entity-placement` [business-requirements · check] Is every entity under its home capability (directly, or in an entity's folder that holds that entity's spec), and is every entity name unique (`mde verify`, Entity placement row)?
  ```check
  Given the application has requirements
  Then every `entity` must be under its capability, each folder there holding the spec of the entity it is named after, and every entity name used once
  ```

## Audit

- Is every entity under its home capability, each folder inside a capability named after the entity whose spec it holds, and entity names unique across the application?
- Is every part of another entity a `composition` row of the parent's Relationships table, with its Cascade, and every link to an entity with its own life a `reference` or `association`?
- Does each entity with parts state the rules across its parts and (when it has more parts than one level needs) its `## Levels`, and are only the parts at the application's level specified?
- Does each capability's overview list the entities it uses, its own first?
