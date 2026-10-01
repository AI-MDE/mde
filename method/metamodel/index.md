# Meta-Model

The MDE Meta-Model is an OKF knowledge bundle. Type definitions are flat: `type: entity` resolves to `entity.md` in this model. Each definition owns its title, description, and icon; this index presents them for navigation.

## Core conventions

- [OKF Profile](okf.md) — representation and frontmatter rules.
- [OKF Model and Tooling Conventions](README.md) — models, type resolution, directory semantics, and tooling.

## Requirements concepts

- [📋 Requirements](requirements.md) — Requirements describe what the application means, needs, allows, constrains, and expects.
- [🌐 Domain](domain.md) — The overall business domain, purpose, boundaries, and capability decomposition served by an application.
- [🧩 Capability](capability.md) — A meaningful business ability or area of responsibility supported by the application.
- [📦 Entity](entity.md) — A durable business concept with identity, information, behavior, relationships, or lifecycle.
- [🎯 Use Case](use-case.md) — A behavioral specification describing how an actor or external trigger achieves a meaningful goal.
- [🔁 Workflow](workflow.md) — A durable end-to-end business process spanning multiple interactions, actors, or states.
- [⚖️ Business Rule](business-rule.md) — A durable constraint, derivation, authorization, eligibility condition, or policy governing business behavior.
- [👤 Role](role.md) — A business responsibility or actor classification relevant to permissions and use cases.
- [DIA Diagram](diagram.md) — A version-controlled visual view of knowledge whose semantics remain owned by the concepts it depicts.

## Work and behavior concepts

- [🎯 Goal](goal.md) — The result the user is ultimately trying to achieve.
- [🔨 Current Work](current-work.md) — The bounded work currently being performed toward a Goal.
- [🧭 Strategy](strategy.md) — Reusable guidance describing how a goal or declared behavior should be approached.

## Attached concerns

- [🧷 Aspect](aspect.md) — A configurable concern attached to a repository/model object; see the [catalog](aspects.json).

## Architecture and Design concepts

- [🏗️ Architecture](architecture.md) — A durable engineering decision or constraint affecting multiple features, components, or future changes.
- [✏️ Design](design.md) — Application-specific realization choices within business requirements and architecture.
- [🖥️ Page](page.md) — An independently meaningful presentation and interaction surface.
- [🔌 API Contract](api-contract.md) — A design contract defining a system operation exposed to consumers.
- [🔗 Integration](integration.md) — A design concept defining interaction with an external system.
- [🗄️ Data Model](data-model.md) — The physical realization of business entities and relationships in the selected persistence technology.

## Verification

- [✅ Verification](verification.md) — Determines whether requirements and design are complete, consistent, and executable.
