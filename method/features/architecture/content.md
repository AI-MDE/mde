---
type: feature
kind: build
id: architecture-content
title: Content
origin: mde
impacts:
  - architecture
---

# Content

## Purpose

The "Content" rules of the architecture Target that no other Feature supplies.

## Impact on architecture

- The overview records layers, boundaries, request flow, and integration points, references the selected stack, and keeps UI, API, service or domain, persistence, and integration concerns separate.
- Each decision states its rationale, constraints, and consequences, and traces to the business needs it serves. It does not restate business requirements or low-level code structure.
- A small application may keep all decisions in the overview plus diagrams; split a topic into its own file only when it becomes substantial.
- **Where the Features are implemented.** The Features the code keeps, build and optional, that the stack does not provide (its `features:`) are each implemented once ([Engineering for reuse](../server/engineering-for-reuse.md)). The overview says, in a few lines, where those shared implementations live and how an entity's code reaches them, so the design and the build use them rather than each capability inventing its own. Which of them are components and which are conventions the code keeps is the architect's judgment.

## Verify

- `decisions-stated` [architecture · check] Is every architecture decision (each leaf section) stated, none left as an empty heading (`mde verify`, Architecture decisions row)?
  ```check
  Given the application has an architecture
  Then every architecture decision must say something
  ```
- `decisions-audited` [architecture · check] Has a second agent audited every architecture decision, its realization in the code judged with a witness (`mde verify`, Architecture audit row)?
  ```check
  Then every architecture decision must be audited
  ```

## Audit

- Does the architecture reference the selected stack and keep its concerns separate?
- Is each decision traceable to business needs, and is each technology choice resolved, supported, and consistent with it?
