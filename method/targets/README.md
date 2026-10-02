# Targets

A Target says what good looks like for one kind of output, and how to check it. It covers both knowledge (requirements, design) and the built application (API, persistence, UI, tests, evidence, documentation, deployment).

Targets and the Meta-model split one job: the [Meta-model](../metamodel/README.md#shape-not-judgment) gives each concept's shape (definition, location, structure, relationships); the Target that governs it gives the judgment (rules, guidance, checks). The [Strategy](../strategy/README.md) decides when Targets apply and how strictly; Architecture and stacks choose the technology.

## Shape of a Target

```markdown
---
type: target
id: api
title: API
---

# API

## Applies when      the work this Target is for (for example: a step adds or changes endpoints)
## Governs           the concept types and outputs it covers (for example: api-contract, entity operations)
## Outputs           what must exist, and where
## Rules             what good looks like: quality criteria, guidance, how to write and maintain it
## Checks            how to verify each rule; a failed check is a Finding
```

A Target is technology-neutral. Stack-specific detail (a framework's conventions, a UI library's profile) belongs to the [stacks](../stacks/README.md), which a Target may point to as "the selected stack's".

## How the Strategy uses Targets

The application records its **Targets in scope** in `specs/architecture/`, from the selected stack's list. In each step of the [step loop](../strategy/README.md#step-loop), the Targets in scope whose *Applies when* matches the step are followed while building, and their Checks are checked at the end; `mde verify` records the evidence, and failures become Findings. The rigor decides whether a failed check blocks.

## Catalog

The [index](index.md) lists the Targets. When a Target changes, update the index with it.

**Transition:** Targets are being moved to the shape above, with the rules and checks from the Meta-model's type definitions and from the Features folded in, and `verification/` replaced by each Target's own Checks. Until a Target is moved, its contributing Features and its verification view still apply.
