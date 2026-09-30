---
type: concept-type
title: Entity
description: A durable business concept with identity, information, behavior, relationships, or lifecycle.
icon: 📦
---

# Entity

An Entity is a durable business concept with identity, information, behavior, relationships, or lifecycle relevant to the application.

Author one file per Entity in Markdown using the MDE Markdown DSL. Preserve relationship labels, cardinalities, distinct roles, and full business meaning.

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
- Features
- Notes

Attributes use `Attribute | Type | Required | Description`, optionally followed by Features.

## Behavior

Entity operations are explicit. Include Create, Read, Update, and Delete, stating when an operation is prohibited, followed by domain operations such as Submit or Approve. Operations remain subject to rules, authorization, and lifecycle constraints.

Use cases invoke Entity operations; they do not duplicate Entity rules.
