---
type: target
id: TARGET-PERSISTENCE-DESIGN
title: Persistence Design Target Profile
applies_when:
  - a work designs the physical data model (storage view, schema) from the entity model
  - a work designs audit/history or concurrency (optimistic locking) for the data
---

# Persistence Design Target Profile

## Purpose

Persistence Design turns the business entity model into the physical data model — storage view, schema, audit/history, and concurrency — as Design Specs the team builds persistence from. It is the design counterpart of the Persistence (implementation) target; the entities themselves are defined in Business Specs.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| storage-view | storage-view-definition | specs/requirements/entities/{entity}.md (## Storage View) | entity | always |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [entity-model](../../features/business-requirements/entity-model.md)
- [semantic-references](../../features/method/semantic-references.md)
- [audit-history](../../features/persistence/audit-history.md)
- [optimistic-locking](../../features/persistence/optimistic-locking.md)
- [schema-from-entities](../../features/persistence/schema-from-entities.md)
- [storage-view-model](../../features/persistence/storage-view-model.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.
