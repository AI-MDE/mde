# Method

The MDEX Method provides the semantics and reusable assets needed for an AI agent to work with an MDEX project while leaving the project's methodology under project control.

## Core AI contract

> **Read the project manifest. Follow the selected Method-owned Strategy. Understand the Goal and Current Work. Inspect the relevant Specs. Produce the requested result.**

## Single behavioral authority

The selected Method-owned Strategy is the project's single authoritative source for AI behavior, controls, gates, required activities, warnings, waivers, and sequencing constraints.

The framework does not impose a separate universal workflow or set of always-applicable behavioral rules. A project may choose a stringent Strategy, a lightweight Strategy, or define its own.

Framework documentation, Commands, Meta-model definitions, Defaults, Architecture guidance, and tools must not silently introduce additional project workflow rules.

## Project manifest

An MDE initiative has a root `mde.json` manifest with `type: "mde"` and paths for `specs`, `app`, `work`, and `method`. Application decisions belong in Specs; Workbench settings belong in App.

The manifest is a map, not a duplicate source of project knowledge.

## Work execution context

`work/goal.md` records the intended result. `work/current.md` references the selected Method-owned Strategy and records current execution context. There is no separate Objective layer.

Current status, notes, reviews, and logs may live under `work/current/`; completed execution context may be preserved under `work/history/`. Provenance and inferred/confirmed status belong in Work. Git remains authoritative for version and release history.

## Specs — durable application knowledge

Application-specific durable knowledge belongs under `specs/`. A project manifest may map different physical paths, but the common conceptual areas are:

```text
specs/
├── requirements/
├── architecture/
├── design/
├── technology/
└── integrations/
```

- Requirements describe required business/application behavior and concepts.
- Architecture describes the selected application architecture and material architecture decisions.
- Design describes realization and interaction design where needed.
- Technology records the selected technology stack and tooling.
- Integrations describe external integration contracts and related durable knowledge.

Specs record what is known. Work records what was done and why.

## Strategy

A Strategy is the project's methodology. It may define activities, controls, gates, dependencies, warnings, review expectations, verification rigor, release conditions, and waiver behavior.

Strategies do not need to prescribe a linear workflow. They may control events or activities by declaring what must or should be true when those activities occur.

Reusable Strategy choices live under `defaults/strategies/`. During project initialization, a user may select or confirm one of those defaults. Work records a reference to the selected definition in `work/current.md`; the definition remains in Method.

## Defaults — selection catalogs only

`defaults/` contains reusable choices that may be consulted during project initialization, when an unresolved selection must be made, or when the user explicitly requests a change.

Architecture and stack defaults must not compete with resolved project decisions. A selected Strategy remains active guidance for the Activities it governs.

Typical catalogs include:

- `defaults/strategies/`
- `defaults/architecture/`
- `defaults/stacks/`
- other selectable defaults where useful

## Meta-model

The Meta-model defines concepts, semantics, structure, and relationships used by Specs and Work. It defines what knowledge means; it does not impose project workflow or behavioral rules.

## Commands

Commands such as `/start`, `/build`, `/verify`, `/review`, and `/release` are optional vocabulary for user intent. Equivalent intent may be expressed naturally.

A Command defines what the user is asking to do. How that intent is controlled is determined by the selected Method-owned Strategy.

## Verification

Verification is a capability and activity. Whether it is required, when it occurs, and what evidence is necessary are determined by the project's Strategy and applicable Specs rather than by a universal framework lifecycle.

## Framework boundary

The framework supplies reusable capabilities, Meta-models, Commands, tools, and selection catalogs. The project supplies its selected Strategy and durable decisions.

The framework location itself need not be hardcoded into the project repository layout; the project manifest may identify how the framework is resolved.

## Contents

- `bootstrap.md` — minimal AI entry point that directs the AI to the project Strategy.
- `commands/` — optional named user intents.
- `metamodel/` — definitions and structure of knowledge concepts.
- `defaults/` — selectable catalogs, including Strategies, Architecture choices, and Technology Stacks.
- `tools/` — executable Method utilities.
- `markdown-dsl.md` — representation rules for Markdown specification concepts.

There is no separate universal Workflow or Rules layer. Project behavior is controlled by the selected Method-owned Strategy.
