---
type: concept-type
title: Entity
description: A durable business concept with identity, information, behavior, relationships, or lifecycle.
icon: 📦
---

# Entity

An Entity is a durable business concept with identity, information, behavior, relationships, or lifecycle relevant to the application. Its rules and checks are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.

## Location

One file per entity, in the MDE Markdown DSL: `specs/requirements/entities/<entity>.md`.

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
- **Relationships**: a bullet linking the related entity's spec, then a description saying how many ("the one employee assigned", "zero or more skills"). A link to a single record becomes a reference on this entity; a "zero or more" link needs nothing, since the other side's reference implies it.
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
