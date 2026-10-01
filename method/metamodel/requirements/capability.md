---
type: concept-type
title: Capability
description: A meaningful business ability or area of responsibility supported by the application.
icon: 🧩
---

# Capability

A Capability is a meaningful business ability or area of responsibility supported by the application.

## Structure

- Purpose
- Scope
- Actors / Roles
- Entities
- Use Cases
- Rules
- Relationships to other Capabilities

## Guidance

One file per capability, `specs/requirements/capabilities/<capability>/overview.md`. It states the capability's purpose, primary actors, business outcomes, its primary entity when that helps define the boundary, and links to its entities, rules, use cases, and pages.

A capability must say something real and specific about this business: concrete operations, constraints, and decisions a builder could implement without guessing. A template with every section present but vague content ("manages records") is not a requirement. Its stated purpose must be reflected in its operations and rules, and capabilities should not read as copies of one another.

## Checks

- Does each capability define purpose, primary actors, outcomes, and (when applicable) a primary entity, with its related concepts linked?
- Is each capability specific and coherent rather than generic boilerplate?
