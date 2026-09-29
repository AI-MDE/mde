# OKF Model and Tooling Conventions

## Purpose

MDE uses OKF as the universal representation for durable knowledge. The MDE Meta-Model is an opinionated model expressed through OKF rather than a special representation embedded in tooling.

This document defines the small set of conventions needed for models, model extension, semantic directories, generic viewers and DSLs, and type-specific tooling.

## Model

A knowledge bundle may declare the model that governs its concepts. A model defines concept types, structure, relationships, constraints, semantics, and declared behavior.

A model is itself an OKF knowledge bundle.

```text
Knowledge Bundle
      |
      | governed by
      v
Model / Meta-Model Bundle
```

Meta-model concepts use ordinary Markdown with YAML frontmatter for machine-readable structure and Markdown body content for meaning, guidance, and examples.

## Structure and behavior

A model may describe both structure and declared behavior.

```text
Meta-Model
   |
   +-- Structure -> Architecture
   |
   +-- Behavior  -> Strategy
```

Architecture and Strategy are not embedded execution code. Architecture realizes structural concerns as durable solution decisions and constraints. Strategy realizes behavioral concerns as guidance for how goals and behavior should be pursued.

Execution belongs to a human, AI, runtime, or tool.

## Extension

The only model-extension mechanism introduced here is `extends`.

A concept may extend another concept:

```yaml
type: ConceptType
name: Entity
extends: Repository
```

A model may likewise extend another model:

```text
MDE Model
    |
    v
Healthcare Model
    |
    v
Physical Therapy Model
```

`extends` means build upon the referenced definition and add or refine local meaning. It does not imply a programming-language class system.

## Directory semantics

Keep OKF navigation separate from directory semantics.

```text
requirements/
├── index.md
├── README.md
├── entities/
├── use-cases/
└── rules/
```

- `index.md` is navigation and progressive disclosure.
- `README.md` is the semantic definition of the directory when the directory itself represents a concept.
- other Markdown files represent contained concepts.

For example:

```yaml
---
type: Requirements
---

# Requirements

Contains the requirements knowledge for the application.
```

A directory without a semantic `README.md` remains an ordinary organizational directory.

The semantic root `README.md` is also the natural place for bundle-level model metadata when needed, keeping such metadata out of the navigation-only `index.md`.

## Workspace exploration

A generic OKF viewer may be given any workspace root. The root need not itself be a knowledge bundle.

The viewer explores directories, discovers OKF knowledge scopes, reads semantic directory descriptions, and resolves the applicable model for each scope. A workspace may therefore contain knowledge governed by different models.

## Generic viewer and DSL

The generic viewer and DSL operate on OKF, not on hard-coded MDE concepts.

They should be able to:

- discover knowledge scopes and concepts;
- determine concept types;
- discover and navigate the applicable model;
- inspect properties and relationships;
- follow `extends`;
- navigate from knowledge to the model that defines its meaning.

MDE is one model expressed through OKF.

## Tooling

Tooling is separate from both knowledge and the model.

```text
Knowledge ----> Model

Tooling ------> Model

Viewer -------> Knowledge
   |
   +----------> Tooling
```

The model does not declare its viewers, editors, or implementation tools. Tools declare which models and concept types they support.

A generic OKF viewer/editor is the fallback. Type-specific tools may enrich the experience for concepts such as Entity, UseCase, BusinessRule, Requirements, or Architecture.

This applies equally to file concepts and semantic directory concepts.

## Tool registry

Tool declarations belong to the tooling package, not the model. A tooling package may expose a simple registry or manifest associating concept types with viewers, editors, or other capabilities.

The physical plugin/discovery mechanism is intentionally left open until a concrete implementation requires it.

## Principles

1. OKF provides the universal knowledge representation.
2. A Meta-Model is itself OKF knowledge.
3. Knowledge is interpreted through its applicable model.
4. `extends` is the simple extension mechanism for concepts and models.
5. `index.md` is navigation; `README.md` may give a directory semantic identity.
6. Architecture realizes structural concerns and constrains the solution.
7. Strategy realizes behavioral concerns and guides the work.
8. Architecture constrains behavior; Strategy guides behavior.
9. Models describe knowledge; tools operate on models and knowledge.
10. Models never depend on tools.
11. Generic OKF tooling remains the fallback when no specialized tool is available.
12. Do not add additional modeling machinery until a concrete requirement demonstrates the need.
