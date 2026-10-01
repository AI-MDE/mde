---
type: feature
id: entity-model
title: Entity model
origin: mde
impacts:
  - business-requirements
  - persistence-design
  - persistence
default: n/a
---

# Entity model

## Purpose

Capture durable business concepts and their information, relationships, behavior and constraints without imposing a storage technique.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.

## Impact on business-requirements

Use the current Entity meta-model. Capture Purpose, Attributes, Relationships, Operations, States/Transitions, Rules, Authorization, Design Semantics and selected object concerns as applicable. Preserve meaningful relationship labels, roles, cardinalities, temporal meaning and ownership. Business identifiers are legitimate when the business uses them; do not fabricate identifiers merely to satisfy a database design.

Review repeatedly referenced durable objects for missing entities. Use human-readable labels for recognition. Keep provenance, unresolved alternatives and question status in Work, linked to affected Specs.

## Impact on persistence-design

Design maps logical entities to the selected storage representation without rewriting business meaning. Key and mapping choices belong in Data Model/Design.

## Impact on persistence

Persist required entities and relationships according to the adopted physical design; declaration alone is not implementation.

## Checks

- Are required entities and relationships present and semantically complete?
- Do operations, rules and access refer to actual declared concepts?
- Are business policy and storage techniques kept in their owning knowledge?
- Are selected object concerns valid for their declared attachment scope?
