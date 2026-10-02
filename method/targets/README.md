# Targets

A Target says what good looks like for one kind of output, and how to check it. It covers both knowledge (requirements, design) and the built application (API, persistence, UI, tests, evidence, documentation, deployment).

Targets and the Meta-model split one job: the [Meta-model](../metamodel/README.md#shape-not-judgment) gives each concept's shape (definition, location, structure, relationships); the Target that governs it gives the judgment (rules, guidance, checks). The Strategy ([Prototype](../strategy/prototype.md), [Guided](../strategy/guided.md), or [Controlled](../strategy/controlled.md)) decides when Targets apply and how strictly; Architecture and stacks choose the technology.

## Where a Target comes from

Targets are compiled from the [Features](../features/README.md): each Feature names the Targets it impacts (`impacts:`) and has an *Impact on <target>* section and Checks for each. A Target lists those Features and does not copy their guidance: the agent reads the Target, then the *Impact on* section and Checks of each listed Feature that applies to the work. Guidance about an engineering concern lives in its Feature; a Target keeps only what no Feature supplies: what it applies to, its outputs, and its own rules about the concept it governs.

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
## Features          every Feature whose impacts name this Target, each with its purpose
## Rules             only the judgment no Feature supplies (optional)
## Checks            how to verify the outputs and the Target's own rules; the listed Features' Checks
                     apply too. A failed check is a Finding
```

A Target is technology-neutral. Stack-specific detail (a framework's conventions, a UI library's profile) belongs to the [stacks](../stacks/README.md), which a Target may point to as "the selected stack's".

## How the Strategy uses Targets

The stack lists candidate Targets. The active Strategy decides whether to select any, which apply to the Goal, and the verification level. Guided work records the selected Targets in `specs/architecture/` and consults those whose *Applies when* matches the work. A work step may remain unverified; a dedicated verification activity checks the selected Targets and records findings and Evidence as the Strategy requires. [Prototyping](../strategy/prototype.md) selects none by default and does not require an Evidence Package. A Target's Outputs and Checks, and its Features' Checks, do not create a gate on their own.

## Catalog

The [index](index.md) lists the Targets. When a Target changes, update the index with it.
