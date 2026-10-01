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
- Aspects
- Notes

Attributes use `Attribute | Type | Required | Description`, optionally followed by Aspects.

## Behavior

Entity operations are explicit. Include Create, Read, Update, and Delete, stating when an operation is prohibited, followed by domain operations such as Submit or Approve. Operations remain subject to rules, authorization, and lifecycle constraints.

Use cases invoke Entity operations; they do not duplicate Entity rules.

## Guidance

- Preserve meaningful relationship labels, roles, cardinalities, temporal meaning, and ownership. Use business identifiers when the business uses them; do not fabricate identifiers to suit a database design.
- Review durable objects that are referenced repeatedly for entities that are missing.
- Declare the applicable CRUD operations, stating prohibitions explicitly, plus meaningful domain operations, with their inputs, results, constraints, lifecycle effects, and permitted roles or context. An internal or system operation needs no user-facing use case, but its trigger and verification must still be explicit.
- Storage mapping belongs in Design (Data Model); declaring an entity does not implement it.

## Checks

- Are required entities and relationships present and semantically complete?
- Are scoped operations explicit, including prohibited behavior and domain operations?
- Are permissions and conditional access defined without invented roles?
- Do operations, rules, and access refer to concepts that are actually declared?
