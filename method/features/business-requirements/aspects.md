---
type: feature
id: business-requirements-aspects
title: Aspects
origin: mde
impacts:
  - business-requirements
---

# Aspects

## Purpose

The "Aspects" rules of the business-requirements Target that no other Feature supplies.

## Impact on business-requirements

Explore the [aspect catalog](../../metamodel/aspects.json) for every concept in scope; never wait to be asked. For the application, each entity, its attributes and relationships, its operations, and each use case, go through the catalog entries whose `appliesTo` includes that kind of object and decide, from the business need:

- **Declare it** when the business needs it, with the options chosen, in the concept's `## Aspects` section (or the attribute table's `Aspects` column): an entity edited concurrently needs `versioning`; one whose changes need accountability needs `audit` (with `createdBy`, `updatedBy`, `history` as required); one that must not be physically deleted needs `softDelete`; a lifecycle needs `stateMachine`; a large collection needs `pagination` and `search`; children kept in an order the user sets (an order's line items) need `ordering`; an entity whose instances form a tree through a parent of the same kind needs `hierarchy`; instances users label freely to find them again need `tags`; an attribute that identifies a record to people is `display`; a business key is `unique`.
- **Leave it out** when the business does not need it. Never declare an aspect to fill a checklist, or because the catalog has it.
- **Ask** when the need is genuinely unclear (should approvals notify the requester; may employees be deleted, or only deactivated): add a question with the default assumed meanwhile ([Questions](../../metamodel/work/questions.md)).

The catalog is vocabulary, not a promise of support: declaring an aspect states a requirement, and its realization is designed and checked separately ([aspect realization](../application-design/aspect-realization.md)).

## Checks

- **Aspects:** Was every in-scope concept considered against the catalog entries that apply to it? Does each declared aspect name a catalog entry valid for that kind of object, with its options chosen? Is each declaration grounded in a business need, and is each unclear need an open question with a default?
