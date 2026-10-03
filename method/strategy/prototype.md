---
title: Prototype
description: Agree the concept, a minimal architecture, and a minimal design, then build a runnable prototype; Targets and Evidence are optional.
order: 1
---

# Prototyping Strategy

Use this Strategy when the current Goal is to discover, demonstrate, or refine a working prototype. The Goal names the desired result; this Strategy keeps Method overhead low while still using the application's selected Architecture and stack.

## Phase 1 behavior — current implementation

Phase 1 is intentionally simple:

- No Targets are selected or enforced by default.
- Give the AI minimal procedural guidance.
- Start requirements at a high conceptual level. Capture the major concepts, relationships, use cases, and only the business rules that are necessary to understand the prototype.
- Do not interrupt early conceptualization with detailed rule, validation, exception, permission, or implementation questions merely because they will eventually be needed.
- Once the shape is understood, elaborate only as far as the current prototype needs.
- Build the whole application normally using the selected Architecture and technology stack.
- Do not introduce a simulated backend in Phase 1. If the selected stack uses an API, services, repository, and database, build those normal components.
- Before writing application code, stop at the [checkpoint](#before-building-the-checkpoint): conceptual requirements, a minimal architecture, and a minimal design, shown to the user for an explicit go.
- Every generated application meets the [runnable baseline](#the-runnable-baseline) from the start.
- Beyond these, formal design artifacts, verification activities, Evidence, and release controls are optional unless the user requests them.
- Record the user's feedback and decisions in Current Work; [its Location](../metamodel/work/current-work.md#location) lists everything `work/` may hold, and nothing else goes there.

The prototype is therefore a lighter way of working, not a separate implementation architecture.

## Before building: the checkpoint

Building starts only after the user has seen, together, and said go to:

- **Requirements, conceptual**: the entities and their relationships, the roles, and the use cases, in Specs. Business rules only where the prototype needs them.
- **A minimal architecture**: the selected architecture and stack resolved in `specs/architecture/overview.md`: languages and frameworks per tier, the database, how the application runs (tiers, ports, its start command), and the [runnable baseline](#the-runnable-baseline) it will meet.
- **A minimal design**: the page set (one line per page: its purpose, its main entity, the roles that use it) and the data model, as each persisted entity's `## Storage View`.

Present them as one short summary and ask for an explicit go. A suggestion, a question answered, or silence is not a go; record the go, and any changes it asks for, in Current Work. Revise and show again when the user asks for changes. This is the one gate of this Strategy: it keeps the prototype from building something the user has not seen.

## The runnable baseline

Even with no Targets selected, a generated application runs from a fresh clone with one command. It follows these Features from the start: [runtime scripts](../features/server/app-runtime-scripts.md) (`mde:install`, `mde:build`, `mde:start`, `mde:health`), [start and health](../features/server/app-start-contract.md), [configuration](../features/server/env-contract.md), and [runnable migrations and seeds](../features/persistence/runnable-migrate-seed.md). In particular `mde:start` creates the configured database when it is missing, applies the migrations and the seed data, and starts every tier; creating the database is never left to the user.

## Progressive elaboration

Prototyping follows the general MDE principle of starting high and moving lower only when useful:

```text
Conceptual
   ↓
Structural
   ↓
Behavioral
   ↓
Detailed
   ↓
Implementation
```

For Prototype work, the AI normally stays light at Requirements and avoids premature detail. Missing lower-level information is not automatically a problem when the work has not reached that level.

Prefer:

```text
infer → propose → visualize → let the user correct
```

over repeated detailed questioning. Ask a detailed question only when its answer is needed to advance the current prototype or when the policy cannot safely be inferred.

## Requirements visualization

Requirements visualization is an MDE capability, not something owned exclusively by this Strategy. When available, after Requirements are sufficiently defined for the current Goal, the user may choose to inspect the model before building further.

Requirements visualization may show:

- entities and their relationships;
- representative seed/sample data;
- navigation through related instances;
- major use cases exercised against representative data.

Its purpose is to answer:

> **Is this the right business/application model?**

It is not the same as a UI prototype.

## UI visualization

A later visualization may let the user experience generated application pages and interactions.

Its purpose is to answer:

> **Is this the right user interaction?**

Backend execution is a separate implementation choice. The phased roadmap below keeps that choice explicit.

## Phased roadmap

### Phase 1 — lightweight Strategy, normal stack

**Status: current.**

Use the Prototyping Strategy with no Targets by default, light Requirements, minimal Method guidance, and normal full-application generation against the selected stack. There is no prototype-specific simulated backend.

### Phase 2 — prototype stack with simulated backend

**Status: planned.**

Add a prototype-oriented stack whose backend is simulated using the existing Runtime and replaceable persistence, such as JSON/seed data or an in-memory repository. The UI should bind to the same application-facing semantics so that the simulated persistence can later be replaced by the normal backend without redesigning the UI.

Phase 2 is an implementation option, not a change to the meaning of the Prototype Goal.

### Phase 3 — to be defined

Reserve the third phase until its scope is explicitly agreed. Do not silently infer or implement Phase 3 from this document.

## Targets and verification

No Targets are selected or enforced by default, even if a stack lists candidate Targets; only the [runnable baseline](#the-runnable-baseline) always applies. Consult a Target only when the user requests it or when it helps the immediate work; consulting one does not silently activate all its Outputs or Checks.

No verification step, `mde verify` run, Evidence Package, coverage report, or release gate is required for this Goal. Useful informal checks are welcome. State what was actually tried, and never label the prototype or an unrun check as verified.

## Completing the Goal

Before reporting the prototype ready, run it yourself as the user would: from a clean state (the database dropped or absent), run `mde:install`, then `mde:start`, then `mde:health`, open the application, and go through each page once. Report what you ran and what you saw. When a step fails, report the actual error and fix it; never report the prototype complete, or hand the user steps to make it start, while it does not start.

Demonstrate the result and ask the user to judge whether it meets the Prototype Goal. Record that decision and material limitations in Work. If the next Goal is to build or harden the result, select the [Guided](guided.md) or [Controlled](controlled.md) Strategy explicitly; prototype code and decisions are not automatically approved Specs or verified Evidence.
