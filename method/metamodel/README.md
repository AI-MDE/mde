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

## Type definitions and discovery

Type definitions live in a flat model directory. A concept declaring `type: entity` resolves to `entity.md` relative to its applicable model root. Type definition files declare `type: concept-type` and own their `title`, `description`, and `icon` frontmatter. `icon` is an optional model extension for display metadata.

`index.md` is the browsable type catalog, grouping links with icons and descriptions drawn from those definitions. It has no populated frontmatter and is not a required machine registry. Tooling discovers type definitions from their frontmatter and filenames; unknown types remain browsable without model metadata. No separate JSON type catalog is maintained.

## Authored knowledge and runtime representations

Application concept knowledge is authored in Markdown using the [Markdown DSL](../markdown-dsl.md), the [OKF profile](okf.md), and the owning type definition. The individual Markdown type definitions and authored concepts are authoritative regardless of the selected Strategy or whether an application is generated or interpreted.

Runtime or build tooling may derive JSON or another representation from authored OKF knowledge. These derived forms are implementation artifacts, not separately authoritative specifications. Verify tool support before relying on a conversion path; record missing support in Work and address its realization through Design.

This authoring convention does not prohibit JSON for schemas, tool configuration, or instance and sample data. Strategy controls how work is approached and verified; it does not change the source of application truth.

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

## How a viewer discovers the metamodel

A knowledge bundle declares its applicable model through a `model` field in the YAML frontmatter of its semantic root `README.md`. This is an MDE convention layered on OKF. The reference identifies the model directory and resolves relative to the declaring `README.md`, not the viewer's working directory.

For example, given this workspace:

```text
workspace/
  mde/method/metamodel/
    README.md
    index.md
    entity.md
  app/specs/
    README.md
    customer.md
```

`app/specs/README.md` declares:

```yaml
---
type: requirements
model: ../../mde/method/metamodel
---
```

The viewer follows these steps:

1. Explore the workspace and read directory `README.md` frontmatter to find model declarations. The workspace root itself need not declare a model.
2. Apply each declaration to its directory and descendants. A nearer directory `README.md` with its own `model` declaration starts a new model scope; a README without that field leaves the inherited scope unchanged.
3. Resolve the declared model directory. Its `README.md` explains the model and its `index.md` provides browsable navigation. The index is optional for discovery and is not parsed as a required registry.
4. For a concept such as `customer.md` declaring `type: entity`, resolve `entity.md` in that model directory. Read the definition's frontmatter for its title, description, and icon, and its body for semantics and guidance. Only definitions declaring `type: concept-type` are treated as type definitions.
5. If the model declares `extends` in its root README frontmatter, resolve that model reference relative to the declaring README as well. Look for a type locally first, then in the extended model. Detect extension cycles and report unresolved references.

If no model is declared, or a model or type definition cannot be resolved, the viewer continues displaying the concept as ordinary OKF knowledge. It preserves the declared type and makes unresolved references visible rather than guessing a model from folder names.

This describes the discovery contract for generic viewers. The current Workbench metadata reader still uses the bundled MDE metamodel directory; per-scope `model` resolution and model inheritance remain to be implemented.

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
