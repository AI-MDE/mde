---
type: concept-type
title: Capability
description: A meaningful business ability or area of responsibility supported by the application.
icon: 🧭
---

# Capability

A Capability is a meaningful business ability or area of responsibility supported by the application. Its rules and checks are in the [business-requirements](../../../targets/requirements/business-requirements.md) Target.

## Location

One folder per capability, `specs/requirements/capabilities/<capability>/`, holding:

```text
overview.md          the capability's own spec
use-cases/           its use cases
workflows/           its workflows
business-rules/      its rules that belong to no single entity
events/              its business events that no entity owns
<entity>.md          each entity whose home is this capability
<entity>/            an entity with parts: its spec (<entity>.md) and its parts' specs (any other folder is an
                     entity's folder: see Entity, Location)
```

## Structure

- Purpose
- Scope
- Actors / Roles
- Workflows: links to its [Workflows](../behavior/workflow.md)
- Conceptual Data Model: a link to its [Conceptual Data Model Diagram](../diagrams/conceptual-data-model-diagram.md), the capabilities' main entities and how they relate
- Entities: the entities it uses, each linking its spec, its own first (those under its folder; an entity with parts by its own spec, its parts with it), then those it uses from other capabilities. An overview from before Method 0.7.0 has `## ABEs`, read the same way
- Use Cases
- Rules
- Features: the [optional Features](../../shared/feature.md) that contribute concepts the capability uses (`work-items`, `comments`), each with its parameters as a JSON object, then, under `### Extends <Concept>`, what the capability adds to a contributed concept: attributes, rules keyed on the Feature's lists, glossary names ([A Feature that contributes concepts](../../shared/feature.md#a-feature-that-contributes-concepts)); and, under `### Lists`, the initial entries of the lists the Feature names (its types), in business terms
- Relationships to other Capabilities

The overview is the capability's front page, and it points rather than contains: a line of purpose, then links to its workflows, its conceptual data model, its entities, its use cases, and its rules. Their content stays in their own files, so reading the overview costs little and the rest is read only when the work needs it.
