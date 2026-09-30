# MDE documentation

MDE helps people and AI maintain application knowledge and carry out engineering work. Docs explain the product; Method defines the concepts and guidance; tools provide the CLI and Workbench.

## Start here

- [Installation](installation.md): one-time workstation installation and application-owned Method model.
- [Quick start](quickstart.md): current source-development path and application startup.
- [Developer guide](developer/README.md): build, test, package, and publish MDE to npm.
- [Product summary](product-summary.md): purpose, value, and ways of working.
- [Operating concepts](operating-concepts.md): how Meta-model, Architecture, Goal, Strategy, Activities, and Work fit together.
- [Goals and Strategies](goals-and-strategies.md): how Work selects Method guidance.
- [Entering business requirements](guides/entering-business-requirements.md): describe business intent in plain language.

## Current Method

The [Method bootstrap](../method/bootstrap.md) is the AI entry point. Follow its references to the [Method model](../method/README.md), [Meta-model](../method/metamodel/overview.md), and [Strategy catalog](../method/defaults/strategies/). Documentation does not add mandatory activities or approval gates beyond the selected Strategy and user instructions.

An initiative uses `mde.json` to locate Specs, App, Work, and Method. Requirements state what is needed; architecture and design describe its realization; App contains implementation and instance data; Work records the Goal, Strategy selection, progress, evidence, and history.

## Technical references

- [Entity Class](entity-class.md): runtime behavior and extension concepts.
- [Layout editor](mdex-layout-editor-spec.md): layout model and editing operations.
- [UI patterns](ui-patterns.md) and [design-system profile](ui-design-system.md): visual design references.
- [Tools README](../tools/README.md): package layout and development commands.

The Entity Class and layout documents retain MDEX terminology and describe the runtime/Workbench experiment. They are not requirements imposed on every application.

## Background and earlier experiments

These documents preserve rationale, proposals, or earlier experiments. Their historical paths, terminology, and workflow descriptions are not current setup instructions; use the Method links above for current guidance.

- [Architecture principles](architecture-principles.md)
- [MDEX architecture](mdex-architecture.md)
- [Brownfield review guide](brownfield-review-guide.md)
- [Greenfield walkthrough](walkthroughs/greenfield.md)
- [Project-assignment proof-of-concept review](project-assignment-poc-review.md)
- [Lessons from AI Hero](lessons-from-ai-hero.md)

The old command reference, plan lifecycle, generated demo captures, videos, and walkthrough site have been retired. The reusable requirements guide and UI reference images have been retained here.
