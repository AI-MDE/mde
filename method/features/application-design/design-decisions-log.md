---
type: feature
kind: build
id: design-decisions-log
title: Design decisions log
origin: mde
impacts:
  - application-design
default: n/a
---

# Design decisions log

## Purpose

Record every significant design choice with its rationale and alternatives, so source
patterns trace back to a decision rather than appearing unexplained.

## Applicability

Applies to the scoped application design concerns. Reuse resolved decisions and the current Meta-model; do not require a separate artifact where the owning concept already records the design.

## External Standards

External standards are background references, not a declaration of compliance.

- **ISO/IEC/IEEE 42010** — https://standards.ieee.org/ieee/42010/6846/
  - ARC-42010-07 (Record architecture decisions and rationale)
- **arc42** — https://arc42.org/overview
  - ARC42-09 (Architecture decisions)

## Impact on application-design

- Record each significant choice in `specs/design/design-decisions.md`: what was chosen, why, and the alternatives considered. A pattern in the code traces back to a decision there.

## Audit

- Are significant decisions recorded with their rationale and alternatives?
