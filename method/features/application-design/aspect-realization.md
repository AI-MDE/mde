---
type: feature
id: application-design-aspect-realization
title: Aspect realization
origin: mde
impacts:
  - application-design
---

# Aspect realization

## Purpose

The "Aspect realization" rules of the application-design Target that no other Feature supplies.

## Impact on application-design

Requirements may declare a required aspect, its scope, and its business options; design explains how the chosen runtime or stack implements it. The aspect catalog defines vocabulary and configuration; it does not promise that every entry has an implementation. For each required aspect in scope, identify:

- the requirement and the concepts or operations it applies to;
- the implementation mechanism and its owning component, including how the declaration reaches it;
- configuration and defaults, required model or storage contributions, and lifecycle hooks or other enforcement points;
- API and UI behavior, authorization, failure handling, and interactions with other aspects, including transaction or ordering concerns;
- scenarios that demonstrate the behavior, using sample data where useful.

Reference an existing shared design rather than duplicating it per entity. Check actual support in the selected runtime or stack: a catalog entry, a declared hook, or a checkbox is not support. Where support is missing, specify the reusable capability or application implementation needed. Known gaps and evidence of support are tracked in Work. A design for future implementation is not evidence that the aspect works. (For example, auditing needs the actor context, audit fields or history store, write hooks, and transaction behavior; versioning needs the version token, an atomic compare-and-update, and a conflict response, chosen for the project's stack.)

## Checks

- Does the design cover the scoped normal, alternate, and failure behavior?
- For each required aspect: is the mechanism specified, and is its support in the stack checked rather than assumed?
- Is each capability design index a thin set of references rather than a copy of the detail?
