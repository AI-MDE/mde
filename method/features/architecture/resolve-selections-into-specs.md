---
type: feature
kind: build
id: architecture-resolve-selections-into-specs
title: Propose and confirm
origin: mde
impacts:
  - architecture
---

# Propose and confirm

## Purpose

The architecture is proposed for the application in front of it, in its stack's idiom, and confirmed by the user, rather than resolved from a preset.

## Impact on architecture

The architecture is proposed for this application and confirmed by the user before anything is built on it ([MDE application contract](../../architecture/overview.md#the-proposal)).

- The selections `mde init` writes (`Selected architecture: mdex-application`, `Selected stack: nest-carbon`) are inputs: the stack is taken or proposed, and the architecture written for this application, never copied from the Method.
- Language, runtime, frameworks, database, UI framework, build tools, hosting and protocols are the application's decisions, recorded in its architecture; `mde.json` only locates areas.
- Recording a proposal does not mean the user confirmed it; the confirmation is recorded in Work. Later changes to the Method's contract or stacks do not change the application's decisions; consult them again only for a missing decision or a requested change.

## Verify

- `overview-resolved` [architecture · check] Does the overview name a stack of the Method and Targets the Method has, with no placeholder (TBD, TODO, "not yet decided") left in the architecture (`mde verify`, Architecture overview row)?
  ```check
  Given the application has an architecture
  Then the architecture overview must name a stack and Targets of the Method, and the architecture leave no placeholder
  ```

## Audit

- Was the architecture proposed for this application (its stack, structure, and decisions) and confirmed by the user, with the Targets in scope recorded?
- Does the architecture diagram show the components and dependencies the architecture decides, and agree with the code built on it?
