# MDE documentation

MDE helps people and AI build and evolve applications together: the AI turns a business story into specifications, a running prototype, a built application, and the evidence that it works, and you steer every step. These docs explain the product; the Method defines the concepts and guidance; the tools provide the CLI and the Workbench. For the short version, start with the [project README](../README.md).

## Start here

- [Quick start](quickstart.md): install, create a project, and start the work with `/proceed`.
- [Writing the business story](guides/entering-business-requirements.md): what to tell the AI, in plain language, with examples.
- [The Workbench](workbench.md): reading the project, the Evidence dashboard, running it live, the App view (Start, Launch), feedback, and ports.
- [Goals and Strategies](goals-and-strategies.md): how the work moves: Goal, Strategy, stages, verify, audit and review, status, and the commands.
- [Prototyping and Progressive Visualization](prototyping.md): conceptual-first requirements, and prototypes on the MDE runtime.

## Understand MDE

- [Product summary](product-summary.md): purpose, value, Strategies, and ways of working.
- [Operating concepts](operating-concepts.md): how Meta-model, Architecture, Goal, Strategy, and Work fit together.
- [Work model: Project and Method](MDE_Work_Model_Project_vs_Method.md): the project's concepts and the Method's, and how a Target's Features, Checks and Audit concerns lead to Evidence.
- [Installation](installation.md): the workstation installation model, and keeping a project's Method up to date (`mde update-app`).

## Current Method

The [Method bootstrap](../method/bootstrap.md) is the AI entry point. Follow its references to the [Method model](../method/README.md), [Meta-model](../method/metamodel/overview.md), and the selected Strategy in [`method/strategy/`](../method/strategy/guided.md). Documentation does not add mandatory activities or approval gates beyond the Strategy and user instructions.

A project uses `mde.json` to locate Specs, App, Work, Evidence, and Method. Requirements state what is needed; architecture and design describe its realization; App contains the implementation and its data; Work records the Goal, the Strategy selection, progress, and history; Evidence holds the proof that the built application works.

## Technical references

- [UI patterns](ui-patterns.md) and [design-system profile](ui-design-system.md): visual design references.
- [Tools README](../tools/README.md): package layout and development commands.
- [Developer guide](developer/README.md): building, testing, and publishing MDE itself.
- [Unifying Features, Aspects, and Design Terms](MDE-Unified-Features-Proposal.md) (implemented in Method 0.3.82; the Aspects and Design Terms retired in 0.3.84): one Feature concept in place of three, every Aspect and Design Term mapped, the need in the requirements and the realization in the design, and evidence that counts the promises proven.
- [Engineering for reuse](engineering-for-reuse.md) (proposal): the model and every Feature implemented once, AI-written code with no repetition, tests as readable data, JSON made readable by the Workbench.

## Background and earlier experiments

These documents preserve rationale, proposals, working records, or earlier experiments. Their paths, terminology (including MDEX, the product's earlier name), and workflow descriptions are not current instructions; use the links above for current guidance.

- [Workflow diagram](mde-workflow-diagram.md): an earlier sketch of the flow. Its stage order and its "prototype after Design" predate the current Method; see [Goals and Strategies](goals-and-strategies.md) for the stages, and [Prototyping](prototyping.md) for when a prototype runs.
- [Architecture principles](architecture-principles.md)
- [MDEX architecture](mdex-architecture.md)
- [Entity Class](entity-class.md): runtime behavior and extension concepts, as first designed.
- [Layout editor](mdex-layout-editor-spec.md): the layout model and editing operations, as first designed.
- [Aspects compared with the earlier model](aspects-comparison.md): a working record of the Aspect catalog's introduction (historical: Aspects are now optional Features, and the catalog is retired).
- [Feature catalog review](feature-catalog-reference-review.md): a working record from before the Feature cleanup; many of its links no longer resolve.
- [Brownfield review guide](brownfield-review-guide.md)
- [Greenfield walkthrough](walkthroughs/greenfield.md)
- [Project-assignment proof-of-concept review](project-assignment-poc-review.md)
- [Lessons from AI Hero](lessons-from-ai-hero.md)

The old command reference, plan lifecycle, generated demo captures, videos, and walkthrough site have been retired. The reusable requirements guide and UI reference images have been retained here.
