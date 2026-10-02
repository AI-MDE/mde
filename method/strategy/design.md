# Design

How the requirements are realized within the selected architecture and stack, captured as the [Design](../metamodel/design/README.md) concepts define. Part of the [Strategy](README.md).

**Targets:** [application design](../targets/design/application-design.md), [API design](../targets/design/api-design.md), [UI design](../targets/design/ui-design.md), [persistence design](../targets/design/persistence-design.md).

## What design does

- Determine how the requirements will be realized for the requested scope: operations, rule enforcement, persistence, API, interaction, and integration, as they apply. Do not create artifacts for concerns outside the scope.
- Check that the design covers the requirements, normal and failure behavior, consistency between contracts, and the architecture. Surface missing business policy instead of inventing it as a design choice.
- For each aspect the requirements need, design how the selected runtime or stack implements it, following Aspect realization in the design Meta-model. Inspect actual support and wiring; being in a catalog is not being implemented. Reuse a suitable shared mechanism or specify what is missing.
- Generate representative, fictional sample data for the scope, following Sample data in the design Meta-model: connected records the user can view, normal and boundary examples, rejection inputs kept apart, loaded repeatably from the project's sample location, and kept in step with the model. Do not wait for a database or UI to create it.
- Reuse existing runtime capabilities and resolved designs where they fit.
- Record the selected realizations in Specs, on the owning concept for small decisions or as a design concept for an independent page, API contract, data model, or integration. Keep provenance and unresolved alternatives in Work and open questions in `work/current/questions.md`. Code alone is not the record of a material design decision.

## Decisions and traceability

Design is the bridge from requirements to code, not a new source of truth.

- Record each significant choice in `specs/design/design-decisions.md`: what was chosen, why, and the alternatives considered. A pattern in the code traces back to a decision there.
- Every design artifact traces to the requirement it realizes: a capability, entity, use case, or business rule. Design entities match the business entities they implement; business logic stays in the domain, not in the UI or persistence.
- A use case's trace runs out of its `usecase` DSL block: attach to a step by its step id, never its sequence number, and resolve each step's `operation.target` to a declared entity operation or page. A step never references a business rule; rules govern the operation it invokes.
- Design never silently changes a use case's actor, intent, steps, or a condition's expected result. If behavior must change, change the use case first.
- A "traces to" line is not traceability: the artifact must actually mirror what it cites.

## Control

- **soft** — Design is thinking done before or while building the affected behavior, not a separate phase; it may evolve through a prototype. Record decisions as they settle.
- **strong** — Before a concept is built: its requirements exist, its design is captured (on the owning concept or as a design concept), consequential decisions are explicit, and the user has reviewed or accepted the design for the scope. When design is reviewed, check that each artifact mirrors what it cites and that every in-scope requirement has a design counterpart; report the design as grounded, or name the drift.
