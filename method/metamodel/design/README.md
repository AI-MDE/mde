---
type: concept-type
title: Design
description: The complete, concrete design of the application, in JSON, realizing the business requirements within the architecture.
icon: ✏️
---

# Design Specification Concepts

Design records application-specific realization choices made within the business requirements and the architecture: how the requirements are realized, not what they mean. Its rules and checks are in the [application-design](../../targets/design/application-design.md) Target and, for its facets, the [UI design](../../targets/design/ui-design.md), [API design](../../targets/design/api-design.md), and [persistence design](../../targets/design/persistence-design.md) Targets.

## Where design knowledge lives

Design is **complete and concrete, in JSON**: everything the code is written from and verification reads. The [Design Catalog](model/design-catalog.md) holds the reusable Features the application uses, with the realization chosen; each [Capability Design](model/capability-design.md) is the full design of one capability: its entities as stored, their operations as carried out, its use cases, and its pages, each linked to the requirement it realizes and carrying the meaning compiled from it: the design is the application's model, the only source the running application reads. What every operation does the same way is the architecture's, stated once. A choice that needs explaining is recorded, with its reason, where it applies: a choice across the application is an architecture decision (`specs/architecture/`); one about an entity or operation, the operation's `why` in its [Capability Design](model/capability-design.md); a choice of Feature or realization, the catalog itself; one for a single page, its line in the page set. There is no separate decisions log. Concepts with independent identity have their own pages. Cross-cutting engineering constraints belong in [Architecture](../architecture/README.md).

| Concern | Design decisions | Owning specification |
| --- | --- | --- |
| Entity operations | Inputs, outputs, what they record, collaborating operations, transaction and failure behavior | The `operations` of the [Capability Design](model/capability-design.md), with the Features they apply |
| Authorization | Which roles may run each operation, derived from the use cases' actors and invoked operations | [Authorization](model/authorization.md) (generated) |
| Business rules | Algorithm, evaluation context, enforcement points, technical errors, transaction boundaries, and concurrency handling | Each [Business Rule](../requirements/behavior/business-rule.md) compiled into the `rules` of the [Capability Design](model/capability-design.md): its condition as the runtime evaluates it, or the [Entity Class](model/entity-class.md) function that decides it; where each operation enforces it (`database`, `service`) and the refusal it gives are in the operation's `enforces`; cross-cutting constraints in Architecture |
| Optional Features | Realization of the optional Features the requirements apply, and the ones the design chooses itself: configuration, affected operations, and integration with the selected runtime or stack | The [Design Catalog](model/design-catalog.md)'s `features` (realization and implementing component), applied in each [Capability Design](model/capability-design.md); shared mechanisms in Architecture |
| Persistence | Entity and relationship mapping, keys, storage constraints, migrations, and realization of the deletion and retention policies | [Data Model](model/data-model.md): each [Capability Design](model/capability-design.md)'s entities, stated in full (table, columns, types, keys, relationships, constraints), within the catalog's naming convention |
| API contracts | Exposed semantic operations, request and response shapes, validation, error mapping, and authorization enforcement | [API Contract](interfaces/api-contract.md) |
| Interaction | Pages, navigation, labels and references, forms, actions, and their states | The page set (`specs/design/page-set.md`) is what the user agrees; each page is then designed in its capability's [Capability Design](model/capability-design.md) `pages`: route, kind, entity or use case, roles, fields, actions, links, following the application's UI conventions (its architecture, after the Method's [UI architecture](../../architecture/ui.md)). |
| Integrations | Contracts, mapping, triggers, retries, idempotency, failure handling, and security | [Integration](interfaces/integration.md) |
| Decisions | Each choice that needs explaining, with its reason | Where it applies: the architecture (`specs/architecture/`) for a choice across the application; the operation's `why` in the [Capability Design](model/capability-design.md) for an entity or operation; the [Design Catalog](model/design-catalog.md) for a Feature's realization; the page set for one page. No separate log |
| Sample data | Representative fictional records, connected relationships, scenario coverage, and repeatable loading | `app/data/seed.json`, keyed by entity name, which the runtime and the Workbench's live data read; scenario descriptions in the owning design |

## Capability design index

When the application is organized by capability, `specs/design/capabilities/<capability>/overview.md` records the capability's primary entity, its module boundary (what it owns and what it consumes from other capabilities), and references to its entities, use cases, and pages.

## Design concepts

- [API Contract](interfaces/api-contract.md)
- [Integration](interfaces/integration.md)
- [Design Catalog](model/design-catalog.md)
- [Capability Design](model/capability-design.md)
- [Entity Design](model/entity-design.md) (retired: in the Capability Design)
- [Authorization](model/authorization.md)
- [Data Model](model/data-model.md)
- Diagrams: [Physical Data Model](diagrams/physical-data-model-diagram.md), [Navigation](diagrams/navigation-diagram.md)
- The page set, `specs/design/page-set.md`: the pages the [UI conventions](../../architecture/ui.md#ui-conventions-the-pages-are-generated-not-designed) give, as agreed with the user, one line each (its purpose, its main entity or use case, the roles that use it, and its links). It is what the pages built are measured against, and what the navigation diagram draws.
