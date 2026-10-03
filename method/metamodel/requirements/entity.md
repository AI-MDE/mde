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

## Relationships

- Use cases invoke its operations.
- Business rules govern its operations, states, and transitions.
- Roles appear in its Authorization.
- Its storage is its `## Storage View`, a Design section in this same file (the [Data Model](../design/data-model.md)); no other file restates its columns.
