---
type: concept-type
title: Interaction Diagram
description: The sequence or flow of a key use-case scenario across the relevant system boundaries.
icon: 🔄
extends: diagram
---

# Interaction Diagram

Shows how a key scenario of a [Use Case](../requirements/use-case.md) plays out across the relevant system boundaries: who or what calls whom, in what order. Maintain one per key scenario, not one per operation.

## Owner and location

Design owns it. Place it in `docs/diagrams/interactions.md`, one diagram per key scenario.

## Content

- Participants at the boundaries that matter (actor, interface, service, store, external system), named as in the design.
- Messages in order, including the failure or alternative paths that change the outcome.
- The use case and scenario it illustrates, named so the link can be followed.

## Maintain

Create it with the design of the scenario it depicts. Update it whenever the design of that scenario changes. It must agree with the use-case steps and the [API Contracts](api-contract.md) and [Integrations](integration.md) it passes through.

## Representation

A Mermaid `sequenceDiagram` in a Markdown fence. Use a `flowchart` when the flow is not message-ordered.
