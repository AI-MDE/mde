# Projects, Work Packages, Goals, and Strategies

## Purpose

MDE uses two familiar levels of organization rather than introducing separate top-level Goal and Objective lifecycle objects:

```text
Project
  has Objectives

Work Package
  has a Goal
```

The Project provides enduring direction and knowledge. The Work Package defines one bounded, releasable piece of work.

## Project

A Project is the larger body of work: an application, maintenance effort, modernization effort, integration effort, or similar initiative.

A Project owns or references:

- Objectives;
- Architecture;
- Standards;
- durable Knowledge / Specs;
- Work Package history.

**Project Objectives** describe the broader outcomes the Project exists to achieve. They may span many Work Packages.

Example:

```text
Project: Billing Modernization

Objectives
- make pricing easier to change
- preserve billing behavior during migration
- improve testability and maintainability
```

## Work Package

A Work Package is a bounded, releasable body of work within the Project.

It contains:

```text
Work Package
├── Goal
├── Scope
├── Strategy
├── Workflow
└── Vertical Slices
```

The **Goal** is the specific result that Work Package should achieve.

Examples:

- Maintenance Project → fix invoice rounding defects.
- Greenfield Project → deliver the first usable employee-management slice.
- Integration Project → synchronize customer creation end to end.
- Enhancement Project → add contract-specific pricing.

A Work Package should normally have one primary Goal. If the intended result changes materially, start another Work Package.

## Relationship between Objectives and Goals

A Work Package Goal may advance one or more Project Objectives:

```text
Project Objective
       ^
       | advanced by
       |
Work Package Goal
```

This gives continuity without requiring an overarching Goal object.

## Strategy

Strategy is reusable guidance for how the AI should approach a Work Package.

Examples include Greenfield and Brownfield strategies.

Strategy does not define a rigid stage sequence. It guides reasoning, evidence, discovery, and preferred approaches.

The user may accept, modify, replace, or omit a suggested Strategy when establishing a Work Package.

## Workflow

Workflow defines how workflow-aware commands conduct the Work Package.

Examples:

```text
Simple
Build -> Verify -> Release

Enhanced
Scope -> Build + Trace -> Verify -> Review -> Release
```

Workflow does not govern ordinary conversation unless explicitly requested.

## Verification

The Work Package selects a Workflow whose verification target defines what must be proven before release. Simple carries the Basic target; Enhanced carries the Standard target.

That may include:

- requirement and goal coverage;
- business rules and use cases;
- tests and code coverage;
- code quality;
- architecture conformance;
- standards compliance;
- security;
- UI impact;
- documentation consistency;
- trace completeness.

## Vertical slices

For Greenfield, Integration, and Enhancement work, prefer meaningful end-to-end slices over building the whole Project by horizontal layer.

```text
User / Event
  -> UI or Interface
  -> Application / Domain Behavior
  -> Data / Integration
  -> Tests / Verification
```

A Work Package may contain one or several slices. Each slice should produce useful evidence and may refine requirements, design, architecture, tests, UI, or documentation.

Do not plan every future slice unless that planning is itself useful to the user.

## Architecture

Architecture belongs to the Project, but it evolves through Work Packages.

### Brownfield

Discover existing architecture from evidence:

```text
Observe
  -> Infer
  -> Explain
  -> Confirm / correct
  -> Record
```

Do not impose preferred defaults over observed reality.

### Greenfield

Start with minimal architecture constraints and evolve them incrementally:

```text
Minimal architecture
  -> useful vertical slice
  -> learn
  -> refine architecture
  -> next slice
```

Material architecture decisions should be surfaced with rationale, consequences, and impacts so the team can review and approve them.

## Active work state

The active Work Package uses:

```text
work/
  goal.md
  status.jsonl
  trace.jsonl
  logs/
```

`goal.md` records the Work Package definition, not a Project-level Goal object.

`status.jsonl` and `trace.jsonl` are append-oriented so the AI can maintain them cheaply.

## Release

A release normally closes the current Work Package and archives it under `history/<work-package>/`.

If more work is required, establish a fresh Work Package Goal based on the current Project state and what was learned.

The next Work Package may advance the same Project Objective without carrying forward an open-ended Goal.

## Principle

**Projects have Objectives. Work Packages have Goals. Projects own enduring architecture and standards. Work Packages deliver bounded change through meaningful vertical slices.**
