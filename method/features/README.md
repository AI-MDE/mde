# Method Features

A Method Feature supplies reusable engineering obligations to one or more output Targets. It is distinct from an Aspect such as audit or versioning attached to a model object. Aspects are defined independently by the [Aspect catalog](../metamodel/aspects.json); Method Features do not own that vocabulary.

## Definition

Each feature declares its title, origin, target impacts, applicability, contributed behavior, and checks/evidence. Category folders support browsing; the `impacts` field defines contributions. Existing semantic `id` values are names, not numbered identifiers.

Features supply output content and acceptance criteria. They do not impose an independent workflow, approval, sequencing, or release policy. The selected Strategy owns those controls. A feature becomes applicable through the current Goal, requested outputs, affected Specs, and resolved Architecture; catalog membership alone does not activate every feature.

## Application decisions

Existing Architecture and Technology Stack decisions are authoritative. Stack-specific examples and suggested layouts in the imported catalog must be adapted to them. Resolve conflicts explicitly; do not silently install a technology or replace the current Meta-model.

## Checks

Checks distinguish artifact inspection, executable tests, environment-dependent checks, and semantic review. A missing environment or unsupported collector is a visible blocked/unsupported result, never a pass. Verification predicates are specifications preserved from the earlier catalog. They are not executable checks in current MDE, and their scope fields require a new collector rather than a renamed legacy model.

Use [Targets](../targets/README.md) for contract application and [the feature index](index.md) for browsing. Feature definitions are the source of contributed behavior and checks; Target verification views reference them rather than duplicating them.
