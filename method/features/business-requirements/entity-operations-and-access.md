---
type: feature
id: entity-operations-and-access
title: Entity operations and access
origin: mde
impacts:
  - business-requirements
  - api-design
  - architecture
default: n/a
---

# Entity operations and access

## Purpose

Define what can be done to each entity and who may do it under the relevant business conditions.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.

## Impact on business-requirements

Declare applicable CRUD operations, explicitly stating prohibitions, plus meaningful domain operations. Record inputs, results, business constraints, lifecycle effects and permitted roles/context. Use cases invoke these operations rather than duplicate policy. Not every internal/system operation requires a user-facing use case; its trigger and verification obligations must nevertheless be explicit.

## Impact on api-design

Expose only the operations the application contract requires. Map requests, responses and failures to the declared meaning and permissions rather than generating arbitrary database endpoints.

## Impact on architecture

Select trusted enforcement points that preserve operation policy across relevant entry paths and propagate required actor/context information.

## Checks

- Are scoped operations explicit, including prohibited behavior and domain operations?
- Are permissions and conditional access requirements defined without invented roles?
- Do exposed API/UI/system entry paths preserve declared policy?
- Are required operation outcomes covered by verification even when no UI is applicable?
