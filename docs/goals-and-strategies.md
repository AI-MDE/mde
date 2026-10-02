# Goals, Work, and Strategies

For the broader relationship between Meta-model, Architecture, Goal, Strategy, Activities, and Work, see [MDE Operating Concepts](operating-concepts.md).

## Goal

A Goal describes the result the user wants to achieve. Record it in `work/goal.md`. Requirements describe the application; the Goal describes the work being pursued.

## Current Work

`work/current/README.md` records current execution context and references the selected Strategy. Work also holds status, notes, reviews, evidence, and history. There is no required Objective, Phase, or Work Package layer.

Keep evidence status, including inferred and confirmed knowledge, in Work with a reference to the affected concept. Specs contain the resulting application knowledge, not work-source-status annotations.

## Strategy

The Strategy belongs to Method (`method/strategy/`): one file per Strategy ([Prototype](../method/strategy/prototype.md), [Guided](../method/strategy/guided.md), [Controlled](../method/strategy/controlled.md)), and the stage pages Guided and Controlled share in `stages/`. Work links the chosen Strategy rather than maintaining a copy.

The selected Strategy guides Activities: prerequisites before an Activity, guidance during it, and checks or evidence afterward. The user controls the Goal and Strategy selection. Existing user authorization remains relevant when deciding what can proceed.

The [Prototyping Strategy](../method/strategy/prototype.md) is intentionally lightweight: no Targets are selected by default, Requirements stay light and conceptual-first, and Phase 1 builds the application normally against the selected stack. The phased prototyping and visualization approach is documented in [Prototyping and Progressive Visualization](prototyping.md).

## Activities

The AI determines the appropriate Activity from the Goal, current state, and selected Strategy. Activities can include requirements analysis, architecture, design, implementation, verification, review, and visualization. Their presence here does not impose a fixed sequence.

Requirements define required features and behavior. Requirements work starts high and progressively elaborates rather than asking for every eventual detail at the beginning. Design determines how to realize the Requirements, including interactions, operations, rules, and representative sample data for viewing and prototyping. Verification compares the result with the relevant Specs and records evidence in Work.

Requirements and UI visualization are optional capabilities that may be used with Prototyping or Guided work. They do not, by themselves, create a new Strategy or mandatory stage.

## Authority

Read the [Method bootstrap](../method/bootstrap.md) and [Method model](../method/README.md) for the operating contract. Commands express intent; tools supply capabilities. Neither replaces the selected Strategy or the user's instructions.
