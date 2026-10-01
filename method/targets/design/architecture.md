---
type: target
id: TARGET-ARCHITECTURE
title: Architecture Target Profile
applies_when:
  - a work selects or changes the implementation architecture (design-time — diagrams, layering, decisions; source realization is checked under the server/api/persistence targets)
---

# Architecture Target Profile

## Purpose

Architecture should preserve capability isolation and prevent AI-generated source from becoming tangled.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| architecture-doc | architecture-definition | specs/architecture/overview.md | — | always |
| architecture-diagram | architecture-diagram | docs/diagrams/architecture.md | — | always |
| interaction-diagram | interaction-diagram | docs/diagrams/interactions.md | — | always |
| shared-infra-source | shared-source-boundary | src/server/shared/ | — | server |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [capability-api-boundary](../../features/api/capability-api-boundary.md)
- [architecture-design](../../features/application-design/architecture-design.md)
- [architecture-diagram](../../features/architecture/architecture-diagram.md)
- [authentication](../../features/architecture/authentication.md)
- [business-event-recording](../../features/architecture/business-event-recording.md)
- [capability-slices](../../features/architecture/capability-slices.md)
- [context-propagation](../../features/architecture/context-propagation.md)
- [cross-cutting-concerns](../../features/architecture/cross-cutting-concerns.md)
- [interaction-diagrams](../../features/architecture/interaction-diagrams.md)
- [layering-boundaries](../../features/architecture/layering-boundaries.md)
- [repository-pattern](../../features/architecture/repository-pattern.md)
- [shared-access-enforcer](../../features/architecture/shared-access-enforcer.md)
- [transaction-boundaries](../../features/architecture/transaction-boundaries.md)
- [user-identity](../../features/architecture/user-identity.md)
- [entity-operations-and-access](../../features/business-requirements/entity-operations-and-access.md)
- [production-runtime](../../features/deployment/production-runtime.md)
- [adapter-isolation](../../features/integration/adapter-isolation.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [semantic-references](../../features/method/semantic-references.md)
- [capability-vertical-slices](../../features/server/capability-vertical-slices.md)
- [logging](../../features/server/logging.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.
