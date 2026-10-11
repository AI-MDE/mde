# Project Assignment Proof-of-Concept Review

> Background reference from earlier MDE/MDEX work. Historical paths and workflow terminology may differ from the current product. See the [documentation index](README.md) for current guidance.

## Purpose

Record observations from the first MDE proof-of-concept test. The test started from the minimal business intent:

> We are a consulting organization, and we assign our staff to various clients' projects. We need to manage project assignments.

The test asked an AI agent to elaborate business requirements, architecture, design, backend, and frontend while following the repository method.

The test implementation was isolated on `test/project-assignment-run-1` so that the generated result could be evaluated without changing the framework baseline.

## What the test demonstrated

A very small amount of initial business knowledge was sufficient for the AI to produce a recognizable application structure. The method and meta-model gave the agent enough guidance to separate business, architecture, and design knowledge and then create an implementation.

The run also exposed where the framework needs stronger knowledge discipline.

## Business elaboration

The AI introduced business concepts that were not explicitly present in the intent, including:

- a Consultant Administrator actor;
- assignment start and end dates;
- current, upcoming, and ended assignment semantics;
- CRUD-style business operations;
- date validation rules;
- reference-data management use cases.

These additions were plausible, but they demonstrate that AI elaboration can turn assumptions into apparent business facts.

This is not necessarily undesirable during early discovery. Early in a project, AI-generated business concepts, requirements, architecture alternatives, technologies, and integration ideas can be useful ways to expand the knowledge space.

Later, once decisions have stabilized, the same behavior can become harmful because the AI may continue changing concepts that the project considers established.

### Resulting principle

Elaboration must be project-configurable rather than universally prohibited.

The project should be able to control elaboration independently for areas such as:

- business knowledge;
- architecture;
- design;
- technology selection;
- integrations.

A useful policy model is:

- `open` — AI may reasonably elaborate and introduce durable knowledge;
- `controlled` — AI may propose new durable knowledge but should obtain approval before adopting it;
- `frozen` — AI should work within established knowledge unless explicitly instructed to change it.

These controls should be independent rather than represented as one global development phase. A project may, for example, freeze its technology stack while business discovery remains open.

## Knowledge provenance

The test suggests value in preserving the distinction between:

- knowledge stated by the user or an authoritative source;
- knowledge derived from existing authoritative knowledge;
- assumptions introduced to make progress.

This should remain lightweight. The objective is not to recreate a traceability ledger, but to prevent inferred knowledge from becoming indistinguishable from confirmed knowledge when that distinction matters.

## Architecture elaboration

The AI selected TypeScript, Node.js, Express, REST, SQLite, a browser frontend, and a single-process deployment model. It also deliberately did not introduce authentication, billing, utilization planning, skills matching, scheduling, or distributed infrastructure.

This was a useful result. Architecture cannot become executable without making technical choices, and early architectural recommendation is desirable.

Technology and architectural elaboration nevertheless need the same configurable control described above. Once a technology decision is established or frozen, the AI should stop repeatedly reconsidering alternatives unless the existing decision becomes infeasible or the user explicitly requests reconsideration.

## Specification structure

The test revealed a structural inconsistency. The generated capability identified several independent use cases, while the detailed specifications partially combined some of them into a broader reference-data use case.

This reinforces the existing meta-model principle that independently modeled concepts should remain independently represented. Convenience in implementation or documentation should not silently collapse distinct business concepts.

## Diagrams as maintained views

The subsequent review identified diagrams as an important representation of specification knowledge.

Expected diagram families are:

### Business

- logical data model: business entities and relationships only, without attributes or physical persistence details;
- use-case diagram: actors and use cases only.

### Architecture

- architecture diagram: significant technical components, boundaries, integrations, and relationships.

### Design

- physical data model;
- interaction diagrams;
- state diagrams where meaningful lifecycle behavior exists;
- web-page navigation diagram.

Diagrams should be maintained views of authoritative specification knowledge rather than independent sources of truth. A diagram should not introduce durable knowledge absent from its underlying specifications, and affected diagrams should be reconciled when authoritative knowledge changes.

Not every possible diagram must exist for every concept. State and interaction diagrams, for example, should be created where they convey meaningful design knowledge.

## What the test did not justify

The proof of concept did not demonstrate a need to reintroduce the heavier machinery of the earlier MDE method, including:

- mandatory plans;
- manifests;
- output ledgers;
- target accounting;
- lifecycle states;
- persistent evidence structures;
- formal release containers.

The observed problems were primarily problems of knowledge representation, elaboration control, and consistency rather than missing workflow machinery.

## Relationship to SDLC workflow

The findings from this proof of concept should not cause the framework to embed an application-development lifecycle.

MDE should maintain application knowledge, implementation, derived views, and information about what changed and what may consequently require reconciliation. An external SDLC workflow may decide when to track those changes, group them into a release, run tests or validation, generate reports, commit them, review them, or deploy them.

Elaboration policy controls what the AI is allowed to change or propose in the application knowledge space. It does not define an SDLC phase.

## Current conclusion

The first experiment supports a minimalist direction:

1. Maintain a clear application knowledge meta-model.
2. Let AI elaborate aggressively when the project permits it.
3. Allow projects to progressively control or freeze areas of elaboration independently.
4. Preserve important distinctions between stated, derived, and assumed knowledge without building a heavy traceability system.
5. Keep independently modeled specification concepts independent.
6. Maintain diagrams as derived representations of authoritative knowledge.
7. Track changes and consequences without prescribing the workflow that consumes them.
8. Add method machinery only when repeated experiments demonstrate that it is necessary.
