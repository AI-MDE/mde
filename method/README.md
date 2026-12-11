# Method

The MDE Method provides the semantics and reusable assets needed for an AI agent to work with an MDE project while leaving the project's methodology under project control.

## The Method in a nutshell

The Method is reusable engineering knowledge for an AI agent. It tells the agent **what to produce, how to produce it, how to establish quality, and how to proceed** toward the current Goal. It is a visible, versioned collection of instructions, models, rules, guidance and reusable assets; it is not the AI agent or an application workflow engine.

| Question | What the Method supplies |
|---|---|
| What to produce? | Applicable specifications, application realization/code, tests, documentation and Evidence, as determined by the Goal result, scope and Targets. |
| How to produce it? | Meta-model, schemas, templates and conventions where provided; architecture guidance, stack presets, reusable Features and guidance on framework capabilities. |
| Is it complete? | Target outputs, required concepts and completeness checks. |
| Is it verified? | Automated checks, executable tests and measured results. |
| Is it audited? | Independent AI judgment for concerns a script cannot settle. |
| Is it reviewed? | Human feedback, decisions and approval where required. |
| How to proceed? | The selected Strategy determines activities, applicable controls, timing and gates within the Goal. |

The Method's quality questions are separate; they are not a mandatory linear lifecycle for every artifact. The agent verifies each piece of work as written. The Goal and Strategy determine which further checks, audits and human decisions are due. Only the verification tool writes the Evidence Package, and an unrun check is never a pass.

## Core AI contract

> **Read the project manifest. Follow the selected Method-owned Strategy. Understand the Goal and Current Work. Inspect the relevant Specs. Produce the requested result.**

## Single behavioral authority

The selected Method-owned Strategy is the project's single authoritative source for AI behavior, controls, gates, required activities, warnings, waivers, and sequencing constraints.

The framework does not impose a separate universal workflow. A project may choose a stringent Strategy, a lightweight Strategy, or define its own. A few rules hold under every Strategy, and [bootstrap](bootstrap.md) states them: the agent verifies its own work once each piece is written and never asks the user to run a check it can run; only `mde verify` writes the Evidence Package; an unrun check is never presented as passed, and no check is met by its shape alone. Everything else (which stages, which Targets, when the whole is verified and audited, and how much that gates the work) is the Strategy's.

Framework documentation, Commands, Meta-model definitions, Defaults, Architecture guidance, and tools must not silently introduce additional project workflow rules.

## Project manifest

An MDE initiative has a root `mde.json` manifest with `type: "mde"` and paths for `specs`, `app`, `work`, `evidence`, and `method`, and for `notes`, the folder of the user's annotations that the agent, the Workbench and the running application all read and write. A path left out takes its conventional folder (`./specs`, `./app`, `./work`, `./evidence`, `./method`; `notes`: `<work>/notes`), so a manifest need only name what differs. Application decisions belong in Specs; Workbench settings belong in App.

The manifest is a map, not a duplicate source of project knowledge.

## Work execution context

`work/goal.md` records the intended result. `work/current/` is the Current Work: its `README.md` (type `current-work`) references the selected Method-owned Strategy and records current execution context. There is no separate Objective layer.

Its status, questions, findings, and release notes sit beside it, and the user's Workbench reviews and annotations under `work/reviews/` and `work/notes/`; [Current Work](metamodel/work/progress/current-work.md#location) lists everything `work/` may hold, and nothing else (scripts, test output, the agent's reports, copies) belongs there. Completed execution context may be preserved under `work/history/`. Provenance and inferred/confirmed status belong in Work. Git remains authoritative for version and release history.

## Evidence — proof of the built application

Evidence is optional: the active Strategy decides whether verification and an Evidence Package serve the current Goal. Prototyping requires neither. When Guided work verifies a Goal, `evidence/README.md` reports the verdict and links to the relevant test reports, coverage, audit reports, and findings as required by the selected Targets. `mde verify` proves the Checks a script settles; a second agent audits the rest (see [`mde verify`](commands/verify.md)). The concepts are defined in `metamodel/evidence/`.

Work records how the job was done; Evidence shows the result.

## Specs — durable application knowledge

Application-specific durable knowledge belongs under `specs/`. A project manifest may map different physical paths, but the common conceptual areas are:

```text
specs/
├── requirements/
├── architecture/
└── design/
```

- Requirements describe required business/application behavior and concepts, by capability.
- Architecture describes the selected application architecture, material architecture decisions, and the selected technology stack with its Targets in scope (`specs/architecture/overview.md`).
- Design describes how the requirements are realized: each capability's design (`specs/design/capabilities/<capability>/design.json`), the page set, the Authorization, the diagrams, and each external system's integration (`specs/design/integrations/<integration>.md`).

Specs record what is known. Work records what was done and why.

## Strategy

A Strategy is the project's methodology and the Method's realization of behavioral concerns. The Meta-model may declare what behavior is meaningful; Strategy defines how that behavior and the current Goal should be approached.

A Strategy may define activities, controls, gates, dependencies, warnings, review expectations, verification rigor, release conditions, and waiver behavior. It operates on knowledge through the applicable Meta-model rather than defining those knowledge types itself.

Guided work proceeds through Requirements, Architecture, the Capabilities (the skeleton, then each capability designed, built and tested together), and Docs, taking those the Goal needs. Each step reads Work, Specs, and App, produces Specs or App guided by its Targets, records the work, and reports its status; a failure gets one fix and is then reported. Moving to the next step is the user's decision.

Architecture is the complementary structural realization: it records durable structural decisions and constraints. **Architecture constrains behavior; Strategy guides behavior.** A Strategy may discover or refine Architecture, but must not silently override an established architectural decision.

`strategy/` offers two Strategies, one file each: one to prototype, one to build. [Prototype](strategy/prototype.md) applies the Prototype Target on the MDE runtime, or its runnable baseline on a full stack; further Targets, formal design detail, and Evidence are optional unless requested. [Guided](strategy/guided.md) builds the application one capability at a time, each verified as it is done; the requirements, the architecture and the first capability are audited before the rest is built on them, the rest when the Goal is claimed; releases are verified. How closely the user follows is the command, not a Strategy: `mde proceed` stops after each step, `mde go` goes on to the Goal. Review is the user's feedback, at any time; it never gates the flow unless the user sets a review to wait on. Current Work links the selected Strategy.

## Architecture and stacks

MDE does not prescribe an application architecture: the builder proposes one for each application, in the idiom of its stack, and the user confirms it. [`architecture/`](architecture/README.md) holds the [MDE application contract](architecture/overview.md), what every application provides whatever its architecture because MDE's tools depend on it, and the [UI conventions](architecture/ui.md). [`stacks/`](stacks/README.md) holds the technology stacks MDE supports, with their candidate Targets. Once resolved into the application's Specs, the Specs govern, and later edits here do not change them.

## Meta-model

The Meta-model defines the language of knowledge: concepts, semantics, structure, relationships, constraints, and declared behavior used by Specs and Work.

The Meta-model itself is OKF knowledge. Knowledge bundles are interpreted through their applicable model, and models may extend other models through the simple `extends` relationship.

The Meta-model declares what knowledge and behavior mean; it does not impose project methodology, controls, gates, or sequencing. Those behavioral controls belong to the selected Strategy.

## Commands

The commands `mde proceed`, `mde go`, `mde verify`, `mde audit`, `mde review`, `mde release`, and `mde update`, said to the agent, are optional vocabulary for user intent: `mde proceed` starts, continues, or moves the work to its next stage, whichever it needs; `mde go` does so from stage to stage, without waiting at each, until the Goal is reached or the work is blocked. Equivalent intent may be expressed naturally.

A Command defines what the user is asking to do. How that intent is controlled is determined by the selected Method-owned Strategy.

## Verification

Verification is a capability and activity. The agent always verifies its own work as it produces it ([bootstrap](bootstrap.md)); when the whole is verified and audited, how much that gates the work, and what Evidence is necessary are determined by the project's Strategy and applicable Specs rather than by a universal framework lifecycle.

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

- `bootstrap.md` — minimal AI entry point that directs the AI to the project Strategy, and what to read when.
- `commands/` — optional named user intents.
- `metamodel/` — definitions and structure of knowledge concepts.
- `strategy/` — the Prototype and Guided Strategies, and Guided's step pages.
- `targets/` — what each kind of output must produce and pass, compiled from the build Features in `features/` (an agent reads the Targets, not the Features).
- `optional-features/` — the optional Features an application may apply to its objects (soft delete, optimistic concurrency, bookmarks…), indexed in `catalog.json`; never compiled into Targets, read when a Spec applies one.
- `architecture/` — the MDE application contract and the UI conventions.
- `stacks/` — technology-stack presets, with their Targets in scope.
- `markdown-dsl.md` — representation rules for Markdown specification concepts.

There is no separate universal Workflow or Rules layer. Project behavior is controlled by the selected Method-owned Strategy.


## Targets

[Targets](targets/README.md) say what good looks like for each kind of output (requirements, design, API, persistence, UI, tests, evidence, documentation, deployment) and how to check it: when each applies, what it governs, its outputs, rules, and checks. The [Meta-model](metamodel/README.md#shape-not-judgment) gives each concept's shape; its Target gives the judgment. The Strategy decides whether Targets are consulted, which are selected, and the timing and rigor of verification; Targets never add a second workflow authority. Targets are compiled from the build [Features](features/README.md), the engineering concerns each contributing rules, checks, and audit concerns to the Targets it impacts; `scripts/compile-targets.mjs` compiles each Target from its skeleton and those Features. The [optional Features](optional-features/index.md) are the other kind ([Feature](metamodel/shared/feature.md)): an application applies them by choice, in its requirements or its design, and proves their promises on each object that applies them.
