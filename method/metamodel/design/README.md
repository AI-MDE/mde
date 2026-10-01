---
type: concept-type
title: Design
description: Application-specific realization choices within business requirements and architecture.
icon: ✏️
---

# Design Specification Concepts

Design records application-specific realization choices made within the business requirements and architecture.

## Design activity

Design determines how the requested requirements are realized within the selected
architecture and technology stack. It includes reasoning about alternatives,
choosing a realization, and checking that the choice preserves business meaning.
It is more than filling document outlines or describing code after it is written.

The following defines the substance and outputs of design. The active project
Strategy assigns AI responsibility and controls timing, depth, review, and gates;
this meta-model does not impose an additional workflow.

| Concern | Design decisions | Owning specification |
| --- | --- | --- |
| Entity operations | Inputs, outputs, execution behavior, collaborating operations, failure behavior, and enforcement of existing authorization and lifecycle rules | Entity Design Semantics |
| Business rules | Algorithm, evaluation context, enforcement points, technical errors, transaction boundaries, and concurrency handling | Rule or owning entity Design Semantics; cross-cutting constraints in Architecture |
| Aspects | Realization of required cross-cutting capabilities, configuration, affected operations, and integration with the selected runtime or stack | Owning concept Design Semantics; shared mechanisms in Architecture |
| Persistence | Entity/relationship mapping, keys, storage constraints, migrations, and realization of the defined deletion and retention policies | Data Model |
| API contracts | Exposed semantic operations, request/response shapes, validation, error mapping, and authorization enforcement | API Contract |
| Interaction | Pages, navigation, semantic labels and references, forms, actions, and loading, empty, validation, error, and success states | Page |
| Integrations | Contracts, mapping, triggers, retries, idempotency, failure handling, and security | Integration |
| Sample data | Representative fictional records, connected relationships, scenario coverage, and repeatable loading for user viewing and prototyping | Project sample/seed data; scenario descriptions in the owning design |

Only concerns relevant to the requested scope need design. An operation can use
existing runtime capabilities and existing design decisions without introducing a
new service, endpoint, or document. Prefer declarative realization where the runtime
can interpret the knowledge; ordinary application code remains an escape hatch.

## Aspect realization

Requirements may declare a required aspect, its scope, and its business
options. Design explains how that requirement is implemented in the chosen runtime
or stack. The aspect catalog defines vocabulary and configuration; it is not a
promise that every catalog entry has an executable implementation.

For each required aspect in scope, the design identifies:

- the requirement and concepts or operations it applies to;
- the selected implementation mechanism and its owning component, including how
  the semantic declaration reaches that implementation;
- configuration and defaults, required model/storage contributions, and applicable
  lifecycle hooks or other enforcement points;
- relevant API/UI behavior, authorization, failure handling, and interactions with
  other aspects, including transaction or ordering concerns where applicable;
- scenarios that demonstrate the required behavior, using sample data where useful.

An existing shared design can be referenced rather than duplicated per entity.
The AI checks actual support in the selected runtime or stack: catalog presence,
a declared hook, or a checkbox alone is insufficient. Where support is missing,
design specifies the needed reusable capability or application implementation
consistent with the architecture. Known implementation gaps and evidence of support
are tracked in Work, without provenance labels or back-references in concepts.
A design for future implementation is not evidence that the aspect already works.

For example, an auditing requirement identifies what changes and actors need to be
recorded. Its design identifies the actor context, audit fields or history store,
write hooks, and transaction behavior. A versioning requirement calls for rejecting
stale updates; its design explains the version token, atomic comparison/update,
and conflict response. These mechanisms are selected for the project's stack,
not assumed from the presence of `audit` or `versioning` in a aspect catalog.

## Sample data for viewing and prototyping

Sample data is a concrete design output: a small, coherent set of fictional
instance records that makes the proposed application understandable and usable
in a preview or prototype. A plan to generate data later is not the same output.
Sample records are instance data, not new entity definitions or business policy.

Useful sample data has:

- meaningful business labels and realistic values rather than placeholder IDs as
  display names;
- valid relationships and enough connected records to demonstrate the scoped
  entities, related collections, and use cases;
- representative lifecycle states and normal and boundary cases supported by the
  model, without inventing states or permissions just to populate a screen;
- separate proposed inputs for rejection/error scenarios, so the normal demo
  dataset remains consistent with the model's constraints;
- a documented way to view it and, when a prototype exists, load or reset it
  repeatably in the development/demo environment.

Use the project's configured sample or seed location and the existing loader or
fixture mechanism. When none exists yet, a small data file with readable examples
is sufficient; a database or UI is not a prerequisite for creating the samples.
Design records explain what the examples demonstrate and how to use them, while
the data stays in its instance-data location. Reuse the samples in prototypes and
verification scenarios rather than maintaining divergent copies.

Fictional sample data is identified as such and kept separate from operational
data. Loading or resetting a demo must not replace unrelated records. Existing
sample sets evolve with relevant entity, relationship, rule, and design changes.
Assumptions and unresolved policy exposed by the examples remain in Work; the
examples do not silently settle them.

## Design knowledge and boundaries

A useful design identifies the requirement or operation it realizes, the chosen
realization and its rationale, the affected contracts or components, and the
failure/boundary behavior needed to verify it. Existing decisions are reused or
updated rather than copied into competing definitions.

Business policy stays in Requirements. For example, the allocation limit and the
meaning of overlapping dates are requirements; the calculation algorithm, atomic
validation/write mechanism, and presentation of a conflict are design. A missing
permission, deletion policy, or business exception is a requirements gap, not a
technical choice for design to invent.

Small realization decisions belong in the owning concept's `Design Semantics`.
Pages, API contracts, physical data models, and integrations use the concepts below
when they have independent identity. Cross-cutting engineering constraints belong
in Architecture. A separate design document is not required for every concept.

Selected realization knowledge belongs in Specs. Evidence status, alternatives
still under consideration, unresolved questions, and the history of decisions
belong in Work, with links from Work to the affected Specs. Concepts, including
Notes, do not refer back to that tracking.

Design verification checks requirement coverage, consistency with the selected
architecture, compatibility between operation/UI/API/storage contracts, and
normal, boundary, and failure scenarios. A diagram or a completed outline alone
does not establish that the design can realize the requirements.


## Independent Design concepts

Independent Design concepts are defined on their own meta-model pages:

- [Page](page.md)
- [API Contract](api-contract.md)
- [Integration](integration.md)
- [Data Model](data-model.md)

This document defines the Design concern and design activity. It does not duplicate those concept definitions.

## Use-case realization

Capture how a use case is realized in its own Design Semantics or in the Page, API Contract, Data Model, and Integration concepts it references. Resolve operations, inputs and context, transaction and concurrency boundaries, authorization enforcement, error outcomes, interaction bindings, and asynchronous or waiting behavior where relevant. Trace realizations to step names and operation references; keep business policy in Requirements.

## Capability design index

When capabilities are used, `specs/design/capabilities/<capability>/overview.md` records the capability's primary entity, its module boundary (what it owns and what it consumes from other capabilities), and references to its entities, use cases, and pages. It is an index, not a re-narration: operations live on entities, behavior in use cases, contracts in API Contracts, and pages in their own specs. Restating them here creates two copies that drift apart.

## Checks

- Does the design cover the scoped normal, alternate, and failure behavior?
- Do operation, API, UI, storage, and integration contracts agree?
- Are actor context, rule enforcement, transaction boundaries, and waits resolved where relevant?
- Is each capability design index a thin set of references rather than a copy of the detail?
