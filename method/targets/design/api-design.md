---
type: target
id: TARGET-API-DESIGN
title: API Design Target Profile
applies_when:
  - a work designs a capability's API surface, endpoints, or operations
  - a work defines entity operations and the access that governs them
---

# API Design Target Profile

## Purpose

API Design specifies a capability's API surface — its operations, the access that governs them, and the standard root operations — as Design Specs the team builds the real API from. It is the design counterpart of the API (implementation) target.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |

_No design-stage API-contract artifact._ The HTTP contract (endpoints, request/response shapes,
status codes) is **generated last from the real routes** into `openapi.yaml` (see the `api`
implementation target / `openapi-contract`), not authored at design. **Operations** are declared
on the entity (`## Operations`), **access** on each operation (roles + scope), and each operation
is **invoked by a use-case step** (the `target` of an `api` operation) — so API design adds no
restated operation/endpoint table. This target governs the operation/access **design** (via the
checks below); the endpoint shape is downstream, code-first.

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [business-transaction-analysis](../../features/business-requirements/business-transaction-analysis.md)
- [entity-operations-and-access](../../features/business-requirements/entity-operations-and-access.md)
- [semantic-references](../../features/method/semantic-references.md)
- [standard-root-operations](../../features/server/standard-root-operations.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.
