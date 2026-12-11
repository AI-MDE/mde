# MDE documentation

MDE (Method Driven Engineering) helps people and AI build and evolve applications together. AI interviews the user, develops structured Requirements, Design and Architecture, builds the application, verifies important claims, and records Evidence. The user steers the Goal and reviews the results.

The documentation is intentionally organized so each topic has one primary home. The Method remains the authoritative source for executable engineering guidance.

## Start here

1. [Product summary](product-summary.md) — what MDE is, its five components, and the Method explained by responsibility.
2. [Quick start](quickstart.md) — install MDE, create a project, and start working with AI.
3. [Tutorial](tutorial/Tutorial.md) — follow an application from requirements through design, architecture, build, verification, and Evidence.
4. [Entering business requirements](guides/entering-business-requirements.md) — describe the business in ordinary language and let AI structure it.
5. [Workbench](workbench.md) — inspect Specs, Work, the running application, reviews, and Evidence.

## Core concepts

- [Operating concepts](operating-concepts.md) — how Meta-model, Architecture, Goal, Strategy, Targets and Features, Work, Verification, Audit, Review, and Evidence fit together; the areas of a project; the stages and the commands.
- [Workflow diagram](mde-workflow-diagram.md) — the stages from a Goal to an application, with verification inside each.
- [Prototyping](prototyping.md) — progressive visualization and prototype behavior.

## Reference

- [Installation](installation.md) — workstation installation and project Method updates.
- [Features](features-report.md) — every Feature of the Method, by Target, with a one-line abstract (generated).
- [UI patterns](ui-patterns.md) — reusable UI patterns.
- [UI design system](ui-design-system.md) — visual design guidance.
- [Developer guide](developer/README.md) — building, testing, and publishing MDE itself.

## The Method

The [Method bootstrap](../method/bootstrap.md) is the AI entry point. It leads to the [Method model](../method/README.md), [Meta-model](../method/metamodel/overview.md), Strategies, Targets, Features, and verification guidance.

A project uses `mde.json` to locate its major areas:

- **Specs** — durable application knowledge: Requirements, Design, and Architecture.
- **App** — implementation and application data.
- **Work** — current Goal, selected Strategy, execution status, questions, findings, and history.
- **Evidence** — proof produced by Verification and Audit.
- **Method** — the project's visible, editable engineering method.

## Archive

Historical proposals, reviews, POCs, and documents using earlier MDEX terminology (among them the architecture principles, the brownfield review guide, and the engineering-for-reuse proposal) are in [`archive/`](archive/README.md). They preserve useful rationale but are **not current MDE instructions**.
