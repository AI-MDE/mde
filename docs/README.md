# MDE documentation

MDE helps people and AI maintain application knowledge and carry out engineering work. Docs explain the product; Method defines the concepts and guidance; tools provide the CLI and Workbench.

## Start here

- [Quick start](quickstart.md): build from source, create a project, and start the work with `/proceed`.
- [The Workbench](workbench.md): reading the project, running it live, the App view (Start, Launch), feedback, and ports.
- [Goals and Strategies](goals-and-strategies.md): the flow of work: Goal, Strategy, stages, verification, status, and the commands.
- [Prototyping and Progressive Visualization](prototyping.md): conceptual-first requirements, and prototypes on the MDE runtime.
- [Entering business requirements](guides/entering-business-requirements.md): describe business intent in plain language.
- [Product summary](product-summary.md): purpose, value, and ways of working.
- [Operating concepts](operating-concepts.md): how Meta-model, Architecture, Goal, Strategy, and Work fit together.
- [Installation](installation.md): the workstation installation model, and keeping a project's Method up to date (`mde update-app`).

## Current Method

The [Method bootstrap](../method/bootstrap.md) is the AI entry point. Follow its references to the [Method model](../method/README.md), [Meta-model](../method/metamodel/overview.md), and the selected Strategy in [`method/strategy/`](../method/strategy/guided.md). Documentation does not add mandatory activities or approval gates beyond the Strategy and user instructions.

A project uses `mde.json` to locate Specs, App, Work, Evidence, and Method. Requirements state what is needed; architecture and design describe its realization; App contains the implementation and its data; Work records the Goal, the Strategy selection, progress, and history; Evidence holds the proof that the built application works.

## Technical references

- [UI patterns](ui-patterns.md) and [design-system profile](ui-design-system.md): visual design references.
- [Tools README](../tools/README.md): package layout and development commands.
- [Developer guide](developer/README.md): building, testing, and publishing MDE itself.
- [Engineering for reuse](engineering-for-reuse.md) (proposal): the model and every design term implemented once, AI-written code with no repetition, tests as readable data, JSON made readable by the Workbench.

## Background and earlier experiments

These documents preserve rationale, proposals, working records, or earlier experiments. Their paths, terminology (including MDEX, the product's earlier name), and workflow descriptions are not current instructions; use the links above for current guidance.

- [Architecture principles](architecture-principles.md)
- [MDEX architecture](mdex-architecture.md)
- [Entity Class](entity-class.md): runtime behavior and extension concepts, as first designed.
- [Layout editor](mdex-layout-editor-spec.md): the layout model and editing operations, as first designed.
- [Aspects compared with the earlier model](aspects-comparison.md): a working record of the Aspect catalog's introduction.
- [Feature catalog review](feature-catalog-reference-review.md): a working record from before the Feature cleanup; many of its links no longer resolve.
- [Brownfield review guide](brownfield-review-guide.md)
- [Greenfield walkthrough](walkthroughs/greenfield.md)
- [Project-assignment proof-of-concept review](project-assignment-poc-review.md)
- [Lessons from AI Hero](lessons-from-ai-hero.md)

The old command reference, plan lifecycle, generated demo captures, videos, and walkthrough site have been retired. The reusable requirements guide and UI reference images have been retained here.
