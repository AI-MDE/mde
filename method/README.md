# Method

The MDE Method provides the semantics and reusable assets needed for an AI agent to work with an MDE project while leaving the project's methodology under project control.

## Core AI contract

> **Read the project manifest. Follow the selected Method-owned Strategy. Understand the Goal and Current Work. Inspect the relevant Specs. Produce the requested result.**

## Single behavioral authority

The selected Method-owned Strategy is the project's single authoritative source for AI behavior, controls, gates, required activities, warnings, waivers, and sequencing constraints.

The framework does not impose a separate universal workflow or set of always-applicable behavioral rules. A project may choose a stringent Strategy, a lightweight Strategy, or define its own.

Framework documentation, Commands, Meta-model definitions, Defaults, Architecture guidance, and tools must not silently introduce additional project workflow rules.

## Project manifest

An MDE initiative has a root `mde.json` manifest with `type: "mde"` and paths for `specs`, `app`, `work`, `evidence`, and `method`. Application decisions belong in Specs; Workbench settings belong in App.

The manifest is a map, not a duplicate source of project knowledge.

## Work execution context

`work/goal.md` records the intended result. `work/current/` is the Current Work: its `README.md` (type `current-work`) references the selected Method-owned Strategy and records current execution context. There is no separate Objective layer.

Current status, notes, reviews, and logs also live under `work/current/`; completed execution context may be preserved under `work/history/`. Provenance and inferred/confirmed status belong in Work. Git remains authoritative for version and release history.

## Evidence — proof of the built application

`evidence/` shows what the application is, so a reviewer can judge it without reading the code. One page, `evidence/README.md`, gives the verdict and a status table that links to the details: test reports with screenshots, test and code coverage, and the architecture review. `mde verify` writes it. Findings live in Work (`work/current/findings.md`) and the guides in the App area (`app/docs/`); the page links to both. The concepts are defined in `metamodel/evidence/`.

Work records how the job was done; Evidence shows the result.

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

A Strategy is the project's methodology and the Method's realization of behavioral concerns. The Meta-model may declare what behavior is meaningful; Strategy defines how that behavior and the current Goal should be approached.

A Strategy may define activities, controls, gates, dependencies, warnings, review expectations, verification rigor, release conditions, and waiver behavior. It operates on knowledge through the applicable Meta-model rather than defining those knowledge types itself.

Strategies do not need to prescribe a linear workflow. They may control events or activities by declaring what must or should be true when those activities occur.

Architecture is the complementary structural realization: it records durable structural decisions and constraints. **Architecture constrains behavior; Strategy guides behavior.** A Strategy may discover or refine Architecture, but must not silently override an established architectural decision.

There is one Strategy, in [`strategy/`](strategy/README.md): a core page read in full (rigor, control principle, stages, step loop, review, user authority) and one file per stage (Requirements, Architecture, Design, Build: backend, Build: frontend, Testing, Release), each with its control at both rigors and the [Targets](targets/README.md) it uses. A project chooses the rigor, `soft` or `strong`, in `work/current/README.md`; the definition remains in Method.

## Architecture and stacks — choices to resolve

[`architecture/`](architecture/README.md) holds technology-independent architecture guidance, whose overview is the architecture a project chooses. [`stacks/`](stacks/README.md) holds technology-stack presets, each with the Targets in scope for it. They are consulted when a project starts, when an unresolved choice must be made, or when the user asks for a change; once resolved into the application's Specs, the Specs govern, and later edits here do not change them.

## Meta-model

The Meta-model defines the language of knowledge: concepts, semantics, structure, relationships, constraints, and declared behavior used by Specs and Work.

The Meta-model itself is OKF knowledge. Knowledge bundles are interpreted through their applicable model, and models may extend other models through the simple `extends` relationship.

The Meta-model declares what knowledge and behavior mean; it does not impose project methodology, controls, gates, or sequencing. Those behavioral controls belong to the selected Strategy.

## Commands

Commands such as `/start`, `/build`, `/verify`, `/review`, and `/release` are optional vocabulary for user intent. Equivalent intent may be expressed naturally.

A Command defines what the user is asking to do. How that intent is controlled is determined by the selected Method-owned Strategy.

## Verification

Verification is a capability and activity. Whether it is required, when it occurs, and what evidence is necessary are determined by the project's Strategy and applicable Specs rather than by a universal framework lifecycle.

## Framework boundary

The framework supplies reusable capabilities, Meta-models, Commands, tools, and selection catalogs. The project supplies its selected Strategy and durable decisions.

Each initialized application owns a complete copy of the Method. The root `mde.json` points to
that local Method, normally `./method`. The installed MDE product supplies the canonical Method
used during initialization, but existing applications do not execute against a hidden Method in
the global installation.

This is especially important for the Meta-model: applications may inspect, version, extend, or
modify their own concept definitions and relationships without changing the workstation-wide
MDE installation.

## Contents

- `bootstrap.md` — minimal AI entry point that directs the AI to the project Strategy.
- `commands/` — optional named user intents.
- `metamodel/` — definitions and structure of knowledge concepts.
- `strategy/` — the Strategy: a core page and one file per stage.
- `targets/` — what each kind of output must produce and pass.
- `architecture/` — architecture guidance, and the architecture a project chooses.
- `stacks/` — technology-stack presets, with their Targets in scope.
- `markdown-dsl.md` — representation rules for Markdown specification concepts.

There is no separate universal Workflow or Rules layer. Project behavior is controlled by the selected Method-owned Strategy.


## Features and Targets

Method [Features](features/README.md) contribute reusable output obligations and checks. [Targets](targets/README.md) define contracts for kinds of results produced or changed by an Activity. They apply directly to current Work. Meta-model definitions remain authoritative for concept meaning and structure; resolved Architecture remains authoritative for realization constraints.

Contracts define required content, coverage, and evidence. The selected Strategy controls readiness, verification gates, acceptance, and explicit waivers. Contract definitions must not introduce a second workflow authority.

The independent verification trigger and guarded completion/release mechanism are specified in the Target documentation; they still require executable implementation.
