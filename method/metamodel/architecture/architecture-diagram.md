---
type: concept-type
title: Architecture Diagram
description: The system's components or layers and the dependencies between them.
icon: 🏗️
extends: diagram
---

# Architecture Diagram

Shows the system's components or layers and the direction of their dependencies. It is an explanatory view of the [Architecture](README.md) decisions, not a separate source of truth.

## Owner and location

Architecture owns it. Place it in `docs/diagrams/architecture.md`, under `## Architecture`. Technical component lifecycle diagrams belong to Architecture or Design according to the concern they describe.

## Content

- Components or layers, named as in the architecture specifications.
- Dependency direction between them, and the boundaries to external systems.
- Only what the architecture specifications decide; leave implementation detail to Design.

## Maintain

Create it with the first architecture specification that introduces a component or layer. Update it whenever a change alters the components or dependencies it shows. When it disagrees with the specifications or the code, resolve the disagreement in the owning concept rather than only editing the diagram.

## Representation

A Mermaid `flowchart` in a Markdown fence, per the [Markdown DSL](../../markdown-dsl.md).
