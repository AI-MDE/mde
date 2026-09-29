# MDEX Method Architecture

## Purpose

MDEX Method defines how application knowledge is structured, how people and AI work with it, and how the result is verified.

> **Method defines the language of the knowledge and guides the work that creates and evolves it.**

The Method is adaptive guidance, not a rigid lifecycle.

## Four pillars

```text
Method
|
+-- Meta-Model
|   +-- what knowledge can exist
|
+-- Strategy
|   +-- how work should be approached
|
+-- AI Guidance
|   +-- how AI participates
|
+-- Verification
    +-- how correctness and completeness are evaluated
```

Defaults, commands, and rules support these four pillars.

## Meta-Model

The Meta-Model defines the language of MDE knowledge. It defines concept types, their structure, relationships, constraints, semantics, and declared behavior.

The Meta-Model itself is represented as OKF knowledge. A knowledge bundle may declare the model that governs it, and models may extend other models using the same simple `extends` relationship used for concept specialization.

Examples include Entity, Attribute, Relationship, Operation, UseCase, Role, and Page.

The Meta-Model is shared by AI, Runtime, and Workbench so they interpret Schema consistently. Method owns the definition; Runtime and Workbench consume it.

## Strategy

Strategy provides reusable guidance for how the AI, a human, or supporting tooling approaches behavior and current work. Strategy is a **behavioral realization**: the Meta-Model may declare what behavior is meaningful, while Strategy describes how that behavior should be approached.

Strategy does not define the knowledge types it operates on; it uses the applicable Meta-Model. This allows a reusable Strategy to operate against different models and model extensions.

Ordinary conversation remains free-form; a Strategy guides reasoning and execution, not a rigid checklist.

A lightweight delivery pattern may be:

```text
Build -> Verify -> Release
```

The selected [Strong](defaults/strategies/strong.md) or [Soft](defaults/strategies/soft.md) Strategy determines the applicable rigor, evidence, and review controls. These guide Activities without adding a separate Workflow controller.

Current work is organized under `work/` with a Goal and a selected Strategy (see `metamodel/goals.md`).

## Architecture and Strategy

Architecture and Strategy are complementary realizations of the model:

```text
Meta-Model
   |
   +-- Structure -> Architecture
   |
   +-- Behavior  -> Strategy
```

**Architecture** is a structural realization. It records durable structural decisions and constraints that govern the solution.

**Strategy** is a behavioral realization. It guides how goals and declared behaviors are pursued within those constraints.

**Architecture constrains behavior; Strategy guides behavior.**

Strategy may discover, produce, or refine Architecture as evidence accumulates. A Strategy must not silently bypass established Architecture. When evidence indicates a material architectural change, surface the decision and resolve it according to the active Strategy.

Workflow/progression and Tooling remain separate concerns: progression governs how bounded work advances; Tooling provides mechanisms for humans and AI to inspect, edit, and manipulate knowledge.

## AI guidance

AI is the primary facilitator of the Method. The bootstrap and supporting rules tell AI how to:

- understand the current Goal and Active Strategy
- load only relevant knowledge
- guide without forcing unnecessary ceremony
- interpret and maintain durable knowledge
- expose consequential interpretations for confirmation
- work incrementally and prefer meaningful, verifiable increments
- maintain work status and meaningful trace
- recognize when the selected Strategy no longer fits
- propose consequential method changes rather than silently imposing them

The user remains in control of goals, decisions, and consequential changes.

## Verification

Verification evaluates whether the knowledge and resulting application satisfy the intended Goal and applicable requirements and constraints.

Depending on the Goal, applicable Specs, risk, and project governance, evidence may include:

- Goal and requirement coverage
- Business Rule and Use Case realization
- scenarios and executable tests
- code quality and static analysis
- architecture conformance
- standards compliance
- security checks
- trace completeness and impact analysis
- documentation and specification consistency

Verification is broader than testing. Passing tests alone do not establish completeness or architectural conformance.

## Strategies, defaults, and commands

**Strategies** guide how a class of problem is approached, such as Greenfield or Brownfield work.

**Defaults** provide reusable starting architecture and technology choices without freezing project architecture.

**Commands** are explicit user-invoked operations such as start, build, verify, review, and release. Commands apply the Method without requiring the user to repeatedly restate its mechanics.

## Work state and history

Active work maintains compact state under `work/` (`goal.md`, `status.jsonl`, `trace.jsonl`, `logs/` — see `metamodel/goals.md`). Release archives the current `work/` under `history/<work-package>/` and a fresh `work/` begins.

Git records what changed. Trace records why meaningful knowledge changed and where it was realized.

## Relationship to Runtime and Workbench

Method does not execute the application and does not depend on the Workbench.

- **Runtime** consumes Schema and Meta-Model to execute applications.
- **Workbench** consumes the Knowledge Base and Meta-Model to provide a dynamic human/AI working environment.
- **Method** defines the shared semantics and guides creation, evolution, and verification.

This allows the Method to be used through the Workbench, AI conversations, commands, repositories, and development environments.

## Architectural principle

```text
Meta-Model   -> defines the language and declared behavior
Architecture -> realizes structural concerns and constrains the solution
Strategy     -> realizes behavioral concerns and guides the work
AI Guidance  -> guides AI participation
Verification -> establishes evidence
Tooling      -> provides mechanisms for interacting with knowledge
```

Together they make application knowledge consistent, evolvable, reviewable, and executable.
