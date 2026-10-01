---
type: feature
id: architecture-design
title: Architecture design
origin: mde
impacts:
  - application-design
  - architecture
default: n/a
---

# Architecture design

## Purpose

Turn business specs into an application design the team can build from — layers, boundaries,
request flow, integration points — referencing the declared stack.

## Applicability

Applies to the scoped application design concerns. Reuse resolved decisions and the current Meta-model; do not require a separate artifact where the owning concept already records the design.

## External Standards

External standards are background references, not a declaration of compliance.

- **ISO/IEC/IEEE 42010** — https://standards.ieee.org/ieee/42010/6846/
  - ARC-42010-01 (Identify the entity/system of interest)
  - ARC-42010-02 (Identify architecture stakeholders)
  - ARC-42010-08 (Record architecture constraints)
  - ARC-42010-11 (Verify architecture-description completeness)
- **arc42** — https://arc42.org/overview
  - ARC42-01 (Introduction and goals)
  - ARC42-04 (Solution strategy)

## Impact on application-design

`specs/architecture/overview.md` records layers, boundaries, request flow, and integration
points, referencing the declared tech stack and keeping UI, API, service/domain, persistence,
and integration concerns separated. Every architecture artifact traces to business specs.

## Impact on architecture

The recorded architecture is what the Architecture target's layering/boundary checks and the
architecture/interaction diagrams are verified against.

## Checks

- Does architecture reference the declared stack and keep UI/API/service/persistence/
  integration concerns separated?
  · evidence: `specs/architecture/overview.md`
  · when: static
- Is each architecture artifact traceable to business specs?
  · evidence: architecture ↔ capability/entity links
  · when: static
