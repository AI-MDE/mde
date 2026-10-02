---
type: target
id: application-design
title: Application design
---

# Application design

What a good design looks like, and how to check it. Design turns the requirements into the realization the team builds from, within the selected architecture and stack, without being source code. Its shape is defined by the [Design](../../metamodel/design/README.md) concepts; the facets have their own Targets: [UI design](ui-design.md), [API design](api-design.md), [persistence design](persistence-design.md).

## Applies when

- the work designs how requirements are realized: operations, rules, aspects, use cases, integrations, or a capability as a whole;
- the work records a significant design decision;
- the work creates or changes sample data;
- the work checks that requirements and design are complete enough to build.

## Governs

[Design](../../metamodel/design/README.md) (design semantics on the owning concepts), the capability design index, use-case realization, the [Interaction Diagram](../../metamodel/design/interaction-diagram.md), design decisions, and sample data.

## Outputs

| Output | Where | When |
|---|---|---|
| Design semantics | on the owning concept (`## Design Semantics`) | for each operation, rule, or use case whose realization needs deciding |
| Design decisions | `specs/design/design-decisions.md` | when a significant choice is made |
| Capability design index | `specs/design/capabilities/<capability>/overview.md` | when the application is organized by capability |
| Interaction diagram | `docs/diagrams/` | for each key scenario crossing system boundaries |
| Sample data | the project's sample or seed location | for the scope being designed |

## Features

Compiled from the Features that impact this Target (`impacts: [application-design]`). Apply each one's *Impact on application-design* section and its Checks to the outputs in scope.

- [Configured data sources](../../features/prototyping/data-source-switch.md): Allow an explicitly selected environment or data source to be changed without rewriting page behavior.
- [Design decisions log](../../features/application-design/design-decisions-log.md): Record every significant design choice with its rationale and alternatives, so source patterns trace back to a decision rather than appearing unexplained.
- [Discoverable application operations](../../features/server/standard-root-operations.md): Let users and automation invoke relevant build, execution and verification functions through a documented operations map.
- [Governed data conversion](../../features/integration/data-conversion.md): Move bounded existing/external datasets into an application's governed production model without confusing conversion with schema migration, seed data, interactive import, or continuous ETL.
- [Integration specification](../../features/integration/integration-spec.md): Every in-scope external system has a non-placeholder contract+adapter design recording how the app integrates with it.
- [Meaningful sample and seed data](../../features/persistence/meaningful-seed-data.md): Provide coherent fictional records that make design, prototyping and verification useful.
- [Model-aligned sample data](../../features/prototyping/model-derived-data-pipeline.md): Provide connected fictional records that explain the model and support usable previews and tests.
- [Production runtime baseline](../../features/deployment/production-runtime.md): Define the operational qualities every selected deployment mechanism must realize: one verified artifact, external configuration/secrets, least privilege, persistence, health, observability, safe database lifecycle, backup/restore, upgrade, rollback, and repeatable evidence.
- [Traceability to business specs](../../features/application-design/traceability-to-business-specs.md): Every design artifact must trace back to business specs (capability, entity, use case, or rule) — design is the bridge, not a new source of truth.

## Rules

### What design does

- Determine how the requested requirements are realized within the selected architecture and stack: reason about alternatives, choose a realization, and check that it preserves business meaning. Design is more than filling outlines or describing code after it is written.
- Design only what the requested scope needs. An operation can use existing runtime capabilities and existing design decisions without a new service, endpoint, or document. Prefer declarative realization where the runtime can interpret the knowledge; ordinary application code is the escape hatch.
- A useful design identifies the requirement or operation it realizes, the chosen realization and why, the affected contracts or components, and the failure and boundary behavior needed to verify it. Reuse or update existing decisions rather than copying them into competing definitions.

### Policy stays in Requirements

Business policy is requirements: the allocation limit and the meaning of overlapping dates are requirements; the calculation algorithm, the atomic validate-and-write mechanism, and how a conflict is presented are design. A missing permission, deletion policy, or business exception is a requirements gap, never a technical choice for design to invent. Selected realizations go in Specs; alternatives still under consideration, open questions, evidence status, and decision history go in Work, linked to the Specs, and concepts never refer back to that tracking.

### Use-case realization

Capture how a use case is realized in its own design semantics or in the Pages, API Contracts, Data Model, and Integrations it references. Resolve operations, inputs and context, transaction and concurrency boundaries, authorization enforcement, error outcomes, interaction bindings, and asynchronous or waiting behavior where relevant.

### Aspect realization

Requirements may declare a required aspect, its scope, and its business options; design explains how the chosen runtime or stack implements it. The aspect catalog defines vocabulary and configuration; it does not promise that every entry has an implementation. For each required aspect in scope, identify:

- the requirement and the concepts or operations it applies to;
- the implementation mechanism and its owning component, including how the declaration reaches it;
- configuration and defaults, required model or storage contributions, and lifecycle hooks or other enforcement points;
- API and UI behavior, authorization, failure handling, and interactions with other aspects, including transaction or ordering concerns;
- scenarios that demonstrate the behavior, using sample data where useful.

Reference an existing shared design rather than duplicating it per entity. Check actual support in the selected runtime or stack: a catalog entry, a declared hook, or a checkbox is not support. Where support is missing, specify the reusable capability or application implementation needed. Known gaps and evidence of support are tracked in Work. A design for future implementation is not evidence that the aspect works. (For example, auditing needs the actor context, audit fields or history store, write hooks, and transaction behavior; versioning needs the version token, an atomic compare-and-update, and a conflict response, chosen for the project's stack.)

### Capability design index

It records the capability's primary entity, its module boundary (what it owns and what it consumes from other capabilities), and references to its entities, use cases, and pages. It is an index, not a re-narration: operations live on entities, behavior in use cases, contracts in API Contracts, pages in their own specs. Restating them creates two copies that drift apart.

### Verifying requirements and design

Verification checks that requirements and design are complete, consistent, and executable enough to realize the business behavior. It never adds design semantics just to make generation convenient: when it finds missing information, update the requirement or design that owns it.

- **A business rule** is verified against representative data, preferably the sample data: start from business objects and a proposed change or operation, navigate declared relationships to the related records, filter, aggregate, or derive the values the rule needs, evaluate it, and return an observable business result. Never verify a rule by passing precomputed totals or hand-picked related records the model should derive. Cover normal, rejection, boundary, historical or inactive, and exception cases. If the model cannot supply what the rule needs, that is a model or design gap.
- **A use case** is complete when it can be performed end to end from the specifications: the authorized actor can start it; its business objects can be identified or selected; required attributes can be supplied or derived; relationships can be traversed; the entity operations exist; its rules can execute against the model; the state change or outcome can be represented; the designed page, action, and navigation carry it out when there is a UI; and success and expected failures are observable.
- **A gap** is diagnostic: identify the owning concept, refine its requirement or design, and verify again. Never solve a gap by duplicating semantics into another artifact.

### Diagrams

Create an interaction diagram with the design of the scenario it depicts, and update it whenever that design changes. It must agree with the use-case steps and the API Contracts and Integrations it passes through.

## Checks

- Does the design cover the scoped normal, alternate, and failure behavior?
- Do operation, API, UI, storage, and integration contracts agree?
- Are actor context, rule enforcement, transaction boundaries, and waits resolved where relevant?
- For each required aspect: is the mechanism specified, and is its support in the stack checked rather than assumed?
- Is each capability design index a thin set of references rather than a copy of the detail?
- Can each in-scope rule be evaluated from business objects through the model, and each in-scope use case be performed end to end from the specifications?
- Does each interaction diagram agree with the use case and the contracts it crosses?
- Do the outputs pass the Checks of each Feature above that applies to them?
