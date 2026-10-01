---
type: concept-type
title: State-Transition Diagram
description: The lifecycle states of an entity or workflow, with the events or operations and guards that move it between them.
icon: 🔀
extends: diagram
---

# State-Transition Diagram

Shows the lifecycle of an [Entity](entity.md) or [Workflow](workflow.md) that has meaningful states: the states, the events or operations that cause transitions, and the guards that constrain them. Create one only where the states are meaningful to the business.

## Owner and location

Requirements owns the business lifecycle. Place it in `docs/diagrams/state-<entity>.md`, one per entity or workflow. Reference it from Architecture or Design instead of keeping a duplicate copy there. Technical component lifecycles are separate and belong to Architecture or Design according to the concern they describe.

## Content

- States, named as in the owning concept's status or lifecycle definition.
- Transitions labelled with the event or operation, and the guard where one applies.
- Initial and terminal states.

## Maintain

Create it when the owning concept defines its states. Update it whenever the states, transitions, or guards change. It must agree with the [Business Rules](business-rule.md) that enforce the guards.

## Representation

A Mermaid `stateDiagram-v2` in a Markdown fence.
