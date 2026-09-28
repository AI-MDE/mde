# Architecture Specification

Architecture records durable engineering decisions and constraints that affect multiple features, components, or future changes.

## Architecture

A durable engineering decision or constraint affecting multiple features or components. Architecture topic documents use `type: architecture`.

Recommended outline:
- Decision or principle
- Rationale
- Constraints / rules
- Consequences
- Exceptions or unresolved alternatives, when applicable

Architecture should not duplicate business requirements or low-level code structure.

## Framework architecture defaults

`mde/method/defaults/architecture/` holds reusable, technology-independent architecture guidance by topic:

- `overview.md`
- `domain-and-access.md`
- `api.md`
- `persistence.md`
- `ui.md`
- `testing.md`
- `deployment.md`
- `governance.md`
- `observability-and-identity.md`
- `validation.md`

These defaults define structural boundaries, constraints, and engineering expectations. They do **not** define an application technology stack.

Language, runtime, frameworks, database products, UI frameworks, build tools, hosting products, protocol choices, and similar implementation technologies belong to project configuration and selected stack presets under `mde/method/defaults/stacks/`.

An application's own `specs/architecture/*.md` should record what is specific to that application rather than copying generic defaults. It may cite the default architecture topic it follows and record only application-specific decisions, exceptions, or overrides.

A small application may consolidate its architecture decisions into `specs/architecture/overview.md` plus diagrams, splitting topics into separate files only when they become substantial.

## Diagrams

Every application must maintain the following diagrams, in a text-based, version-controllable format where practical so they live alongside and stay consistent with the specifications and code they describe:

- Architecture diagram — the system's components/layers and their dependencies.
- Use-case diagram — actors and the use cases they perform.
- Logical Data Model (LDM) — business entities and their relationships, independent of storage technology.
- Physical Data Model (PDM) — the persisted representation, when persistent structured data exists.
- Interaction diagram(s) — sequence/flow of key use-case scenarios across relevant system boundaries.
- Business state-transition diagram(s) — lifecycle states, events or operations, and guards for entities or workflows with meaningful states; owned by Requirements.

Create them at the same time as the first relevant architecture and design specifications and update them whenever a change affects what they depict.

Place use-case diagrams, the LDM, and business state-transition diagrams in `requirements/diagrams.md`. Place system component/dependency diagrams in `architecture/diagrams.md`, and design-level diagrams (such as the PDM and page/navigation diagrams) in `design/diagrams.md`, consistent with `structure.md`. Technical component lifecycle diagrams belong to Architecture or Design according to the concern they describe. Reference Requirements business lifecycle diagrams rather than maintaining duplicate copies in Architecture or Design.
