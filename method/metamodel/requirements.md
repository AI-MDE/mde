# Requirements Specification Concepts

## Required contents

A requirements specification for an application must capture, at minimum: the domain, its
requirements diagrams, capabilities, business rules, roles, workflows, entities, and use
cases. Omit a category only when the business genuinely has nothing to say for it (e.g.
no cross-use-case workflow exists yet) — do not skip a category merely because it takes
effort to write.

## Domain

The overall business domain the application serves: its purpose, scope/boundaries, and
the areas of responsibility (capabilities) it decomposes into. One `requirements/domain.md`
file per application; it is an overview, not a per-instance concept.

Recommended outline:
- Purpose
- Scope / Boundaries
- Capability Map (links to `requirements/capabilities/*.md`)
- Glossary, when domain terms are not self-evident

## Diagram

The requirements diagrams file, `requirements/diagrams.md` (type `diagram`), must maintain these text-based, version-controllable diagrams:

- Use-Case Diagram — a VS Code-compatible Mermaid diagram using UML use-case conventions to show actors and the use cases they perform, grouped by capability where useful.
- Logical Data Model (LDM) — business entities and their relationships, independent of physical storage.
- State-Transition Diagrams — business lifecycle states, triggering events or operations, and transition guards for entities or workflows with meaningful states. Omit these only when no meaningful business lifecycle exists; do not invent states to fill a diagram.

Recommended outline:
- Purpose
- Use-Case Diagram
- Logical Data Model
- State-Transition Diagrams
- Constraints

Maintain the Use-Case Diagram with UML use-case conventions in Mermaid so it renders in
standard VS Code Markdown preview. Update these diagrams whenever a change affects the
roles, capabilities, use cases, entities, or business relationships they depict. Physical
persistence details belong in `design/diagrams.md`, not in the LDM.

Business state-transition diagrams belong in `requirements/diagrams.md`. Use Mermaid
`stateDiagram-v2` and link each diagram to its owning Entity or Workflow and relevant
operations/rules. States, transitions, and guards remain defined by those concepts;
diagrams are consistent views, not independent policy definitions. Update the view
when those requirements change. Technical component lifecycles belong in Architecture
or Design according to their owning concern, not in business requirements.

## Capability

A meaningful business ability or area of responsibility supported by the application.

Recommended outline:
- Purpose
- Scope
- Actors / Roles
- Entities
- Use Cases
- Rules
- Relationships to other capabilities

## Entity

A durable business concept with identity, information, behavior, relationships, or lifecycle relevant to the application.

Author one file per entity, in Markdown, using the [Markdown DSL](../markdown-dsl.md)
syntax and the outline below. Markdown is the only authored format, regardless of how
the application is realized — this is true whether the application generates a separate
codebase (Verified Generation) or is interpreted directly by an MDEX runtime. A runtime
that needs a different representation (for example JSON) derives it from the Markdown at
load time; that derived form is never hand-authored or kept as a second copy.

Preserve relationship labels (including plural collection names), cardinalities,
distinct roles, and full business descriptions; retaining only target entities and
foreign keys is not a complete conversion.

Markdown entity tables:

- **Attributes** — columns `Attribute | Type | Required | Description`, optionally
  followed by `Features`. The Required column is the `required` attribute
  feature; do not list it again under Features. `Features` names other attribute-level
  features from the [feature catalog](features.json), such as `unique`, `display`, or
  `generated`.
- **Features** — entity-level features from the feature catalog, as
  `Feature | Options | Notes`. Options are `name: value` pairs defined by that
  feature's catalog options. Omit the section when no feature applies. A feature says
  *what* the entity needs, including its business scope and relevant options.
  Design specifies *how* each required feature is implemented within the selected
  architecture/stack; a catalog entry or declaration does not prove runtime support.
  See [Feature realization](design.md#feature-realization).

```markdown
## Features

| Feature | Options | Notes |
|---|---|---|
| audit | createdBy: true, updatedBy: true | |
| versioning | | Prevents conflicting edits |
```

Entity operations:

Author `## Operations` as a Markdown bullet list, one named operation per item,
using `- **Operation name**: business purpose and applicable rules.` Do not combine
several operations in a prose sentence or leave CRUD implicit in "maintain".

Include **Create**, **Read**, **Update**, and **Delete** explicitly, followed by
additional business operations such as Submit or Approve. Read includes viewing
one record and listing records. If a CRUD operation is prohibited by the business
model, retain its list item and state that it is not supported and why.

CRUD operations remain subject to the entity's rules, authorization, and lifecycle
constraints; listing an operation does not grant permission or bypass business
behavior. Reference the owning rules instead of copying their definitions. Custom
operations describe their business effect and may use CRUD behavior internally.
Use cases identify the declared operation by name and link to the entity's Operations
section. Do not expose persistence details or invent delete/cascade policy.

Example:

```markdown
## Operations

- **Create**: Create a record subject to the entity's rules.
- **Read**: View a record or list records.
- **Update**: Change a record subject to the entity's rules.
- **Delete**: Remove a record subject to the entity's rules.
- **Approve**: Approve the record according to its approval rule.
```

Open questions about an entity belong in the current work (`work/questions.md`), not in
the entity file.

Recommended outline:
- Purpose (required)
- Attributes (required)
- Relationships (required)
- Operations (required)
- States
- Transitions
- Rules (required)
- Authorization
- Design Semantics
- Features
- Notes

## Use Case

A structured behavioral specification describing how an actor or external trigger uses the system to achieve a meaningful goal.

Recommended outline:
- Goal (required)
- Actors (required)
- Trigger (required)
- Preconditions
- Input
- Context
- Flow (required)
- Alternatives / Conditions
- Outcome (required)
- Output
- Postconditions
- Related Use Cases
- Invoked Entity Operations
- Related Pages
- Design Semantics

Use one file per use case. Do not group many use cases into one document merely because they are related.

## Workflow

A durable, end-to-end business process or lifecycle that sequences multiple use cases,
actors, and states over time — distinct from a single use case in that it spans more than
one actor-triggered interaction (e.g. a multi-step approval process, an onboarding
sequence, or a status lifecycle driven by more than one use case).

Recommended outline:
- Purpose
- Trigger
- Participants / Roles
- Steps (referencing the Use Cases and Rules each step invokes)
- Resulting States / Transitions
- Exceptions / Alternate Paths
- Related Use Cases
- Related Rules

Use one file per workflow. Do not model a workflow only as prose inside a capability or
use case file when it has its own identity spanning multiple use cases — link to it
instead. A capability with no process spanning multiple use cases has no workflow to
document; do not invent one.

## Business Rule

A durable business constraint, derivation, authorization, eligibility condition, or policy that governs business behavior.

Rules are requirements knowledge. Structure them so their business meaning can be
understood, implemented, and tested without inventing policy. Precision about units,
time boundaries, populations, and exceptions is requirements definition, even when
an implementation first exposes the need for that precision.

Recommended outline:
- Statement (required)
- Kind (required)
- Applies To (required)
- Inputs (required)
- Condition (required)
- Constraint / Result (required)
- Violation Outcome
- Exceptions
- Rationale / Business Basis
- Related Entities
- Related Use Cases
- Scenarios (required)
- Design Semantics
- Standalone Prototype
- Verification Intent

Section meanings:

- **Statement**: the business policy in plain language.
- **Kind**: constraint, derivation, authorization, eligibility, or policy.
- **Applies To**: the owning entity or business concept, the affected operations or
  events, and the scope of evaluation. Use cases reference the owning behavior;
  they do not own a duplicate rule.
- **Inputs**: the business facts needed to evaluate the rule, with links to their
  owners. Identify units, relevant populations, and time boundaries where applicable.
- **Condition**: when the rule applies. State "Always for the listed operations"
  when there is no additional condition.
- **Constraint / Result**: the precise predicate, calculation, permission decision,
  or required result. Describe edits and boundary cases when they affect meaning.
  Use business terms or a formula; do not prescribe an implementation algorithm.
- **Violation Outcome**: for a rule that can reject an action, describe the business
  response and what must remain unchanged. Omit for a pure derivation with no
  violation behavior.
- **Exceptions**: explicit business exceptions and their effect. Do not invent an
  override or claim that none exist merely because none have been discussed.
  Unresolved policy questions and evidence status belong only in Work.
- **Rationale / Business Basis**: the business reason or governing policy, not the
  authoring history or confirmation status.
- **Scenarios**: concrete inputs and expected business outcomes, preferably a
  `Situation | Expected result` table. Include normal, boundary, and violation
  cases where applicable. Scenarios illustrate the rule rather than redefine it.
- **Design Semantics**: a clearly separated realization section for algorithms,
  technical enforcement points, transaction handling, and representations. Larger
  realization choices may be linked to Design or Architecture. Do not put business
  decisions here merely because they require precise definitions.
- **Standalone Prototype** and **Verification Intent**: optional executable links
  and intended checks. Neither substitutes for the business definition.

The active Strategy controls when gaps are resolved; this structure adds no approval
or sequencing gate. Record uncertainty and proposals in `work/`, with references
from Work to the affected concept and section, never back from concept Notes.

## Role

A business responsibility or actor classification relevant to permissions or use cases.

Recommended outline:
- Purpose (required)
- Responsibilities (required)
- Permissions / Constraints (required)
- Related Capabilities
- Related Use Cases
