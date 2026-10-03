# Targets

A Target says what good looks like for one kind of output, and how to check it. It covers both knowledge (requirements, design) and the built application (API, persistence, UI, tests, evidence, documentation, deployment).

Targets and the Meta-model split one job: the [Meta-model](../metamodel/README.md#shape-not-judgment) gives each concept's shape (definition, location, structure, relationships); the Target that governs it gives the judgment (rules, guidance, checks). The Strategy ([Prototype](../strategy/prototype.md), [Guided](../strategy/guided.md), or [Controlled](../strategy/controlled.md)) decides when Targets apply and how strictly; Architecture and stacks choose the technology.

## Where a Target comes from

A Target is compiled from the [Features](../features/README.md) by [`scripts/compile-targets.mjs`](../scripts/compile-targets.mjs). Only its skeleton is authored: the frontmatter (`id`, `title`, `applies_when`, and optionally `requires` and `inputs`), its **Purpose**, and its **Outputs**. Everything else comes from the Features whose `impacts` name the Target:

- **Composed behavior**, in the Target: each Feature's *Impact on <target>* section, under the Feature's title and tagged `[feature: <id>]`.
- **Validation checks**, in `verification/<target>.md`: each Feature's Checks.
- **Audit**, in `audit/<target>.md`: each Feature's *Audit*, under the first Target it impacts, for a fresh session judging the running application.
- [`catalogue.json`](catalogue.json): every Target's id, *applies when*, requires, inputs, outputs, and path, to decide relevance without opening the Targets.

A Feature's *Rationale* and *Detail* compile nowhere. A rule a Target needs that no existing Feature covers gets a Feature of its own (for example the business-requirements concept rules in `features/business-requirements/`).

Never edit the composed sections: change the Feature and recompile (`node method/scripts/compile-targets.mjs`); recompiling an unchanged Method produces no diff. To change a Target's purpose, applies-when, or outputs, edit its skeleton part and recompile.

## Shape of a Target

```markdown
---
type: target
id: api
title: API
applies_when:
  - the work creates or changes endpoints or route handlers
---

# API

## Purpose              what the Target is for and what it governs           (authored)
## Outputs              what must exist, and where                           (authored)
## Composed behavior    each contributing Feature's Impact on section        (compiled)
## Validation checks    a pointer to verification/<target>.md                (compiled)
```

A Target is technology-neutral. Stack-specific detail (a framework's conventions, a UI library's profile) belongs to the [stacks](../stacks/README.md), which a Target may point to as "the selected stack's".

## How the Strategy uses Targets

The stack lists candidate Targets. The active Strategy decides whether to select any, which apply to the Goal, and the verification level. Guided work records the selected Targets in `specs/architecture/` and consults those whose *Applies when* matches the work. A work step may remain unverified; a dedicated verification activity checks the selected Targets, an audit uses their audit views, and they record Findings and Evidence as the Strategy requires. [Prototyping](../strategy/prototype.md) selects none by default and does not require an Evidence Package. A Target's outputs and checks do not create a gate on their own.

## Catalog

The [index](index.md) lists the Targets. When a Target changes, update the index with it.
