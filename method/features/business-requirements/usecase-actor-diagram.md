---
type: feature
id: usecase-actor-diagram
title: Use Case / Actor diagram
origin: mde
impacts:
  - business-requirements
default: n/a
---

# Use Case / Actor diagram

## Purpose

A logical view of **who does what** — the actors/roles and the use cases they perform, and how
use cases relate (uses/extends) — derived from the use-case catalogue and the actor/role
model. A view, never a new source of truth; it visualizes the BA text, it does not replace it.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.

## Impact on business-requirements

When business analysis defines or refines actors, roles, or use cases, produce a Use Case /
Actor diagram as a Mermaid diagram in `docs/diagrams/use-cases.md` (under `## Use Cases &
Actors`): every primary **actor/role** appears as a node, every **use case** from the catalogue
appears as a node, and each actor is linked to the use cases it performs. Where the catalogue
declares `uses` (a step invoking another use case) or `extends` (behaviour augmenting a base
use case), show them with a labelled edge — the two are different relationships and must not be
drawn alike.
Group by capability and lay out to avoid crossing lines (split per-capability if large). Every
actor traces to the actor/role model (`actor-and-role-model`) and every use case traces to a
`specs/requirements/capabilities/<slug>/use-cases/<slug>.md`. Lives under `docs/diagrams/`, never
`specs/`.

## Checks

- When actors/roles or use cases are in scope, is there a Use Case / Actor diagram in
  `docs/diagrams/use-cases.md` showing each primary actor, each catalogued use case, the
  actor→use-case links (and uses/extends where declared), each node tracing to its
  actor/role model or use-case file, laid out to avoid crossing lines?
  · evidence: `docs/diagrams/use-cases.md`
  · when: static
- Does the diagram cover **every** in-scope use case and actor (none dropped) and introduce no
  use case or actor absent from the BA text?
  · evidence: diagram nodes vs. use-case files + actor/role model
  · when: static
