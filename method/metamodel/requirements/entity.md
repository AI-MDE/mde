---
type: concept-type
title: Entity
description: A durable business concept with identity, information, behavior, relationships, or lifecycle.
icon: 📦
---

# Entity

An Entity is a durable business concept with identity, information, behavior, relationships, or lifecycle relevant to the application. Its rules and checks are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.

## Location

One file per entity, in the MDE Markdown DSL, in its [ABE](abe.md)'s folder under the ABE's capability: `specs/requirements/capabilities/<capability>/<abe>/<entity>.md`. The entity whose file is named after the folder is the ABE's **Primary Entity**; its spec also carries what belongs to the ABE as a whole (its Rules across entities and its `## Levels`).

Applications created before ABEs keep their entities in `specs/requirements/entities/<entity>.md`; the runtime reads both. Entity names are unique across the application, wherever the file sits.

## Structure

- Purpose
- Attributes
- Relationships
- Operations
- States
- Transitions
- Rules
- Authorization
- Design Semantics
- Aspects
- Notes

Attributes use `Attribute | Type | Required | Description`, optionally followed by Aspects. Operations list the applicable Create, Read, Update, and Delete and the domain operations (such as Submit or Approve).

The MDE runtime runs an entity from this spec as written (so a prototype, and the Workbench's live data, need no other definition of it). It reads:

- **Attributes**: a Type of `uuid`, `string`, `text`, `number`, `integer`, `decimal`, `boolean`, `date`, or `datetime`; `enum`, with its values listed in the Description (`Full-time, Part-time, Contractor`) or as `enum(A, B)`; or another entity's name, for a reference (also written `Client ref`). `id` (or the first `uuid` attribute) is the key.
- **Relationships**: a table, one row per related entity:

  ```markdown
  | Related | Role | Cardinality | Kind | Cascade | Description |
  |---|---|---|---|---|---|
  | [Customer](../customer/customer.md) | belongs to | 1 | reference | delete: restrict | The customer who owns the equipment. |
  | [Availability](availability.md) | has availability | 0..* | composition | delete: cascade | When the resource can be booked. |
  ```

  - **Related** links the related entity's spec.
  - **Role** is the business meaning, read from this entity to the related one ("belongs to", "assigned to"); diagrams label the line with it.
  - **Cardinality** is how many related records one of these has: `1`, `0..1`, `0..*`, or `1..*`. A `1` or `0..1` becomes a reference on this entity (required for `1`); a `0..*` or `1..*` needs nothing here, since the related entity's reference implies it.
  - **Kind** is `association`, `composition`, or `reference`. A composition's related records belong to this one and have no life of their own; a reference or association's have their own lifecycle.
  - **Cascade** is what an `update` or `delete` of this record does to the related records: `cascade`, `restrict`, `detach`, or `none` (`delete: cascade; update: none`). It is business behavior the built application implements; the runtime does not apply it.

  Older specs list relationships as bullets (a link, then "the one …" or "zero or more …"); the runtime still reads them, guessing the cardinality from the words.
- **Operations**: `- **Create** — …`. Read gives listing and viewing; an operation described as not permitted is left out.
- **States**: `- **Active** — …`, the first being the initial state, held by the `enum` attribute whose values are the states.
- **Transitions**: `- Active → Inactive: Deactivate`, from one or several states (`Draft, Submitted → Cancelled: Cancel`); the named operation performs it.
- **Authorization**: a table, one row per operation and one column per role, each cell `Yes`, `No`, or `Conditional`. The runtime enforces it for the role a request names; authorization written only as prose is not enforced.

Rules stay prose and are not executed.

## Relationships

- Use cases invoke its operations.
- Business rules govern its operations, states, and transitions.
- Roles appear in its Authorization.
- Its storage is its `## Storage View`, a Design section in this same file (the [Data Model](../design/data-model.md)); no other file restates its columns.
