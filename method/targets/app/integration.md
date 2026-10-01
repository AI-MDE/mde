---
type: target
id: TARGET-INTEGRATION
title: Integration Target Profile
applies_when:
  - a work connects the application to an external, existing, legacy, or third-party system
  - a work creates or changes an outbound or inbound API client, event consumer or publisher, file exchange, synchronization process, webhook, or shared-data boundary
  - a work imports external contracts for implementation rather than analysis only
---

# Integration Target Profile

## Purpose

Integrations are explicit application boundaries. The application owns its domain model;
an adapter translates between that model and the external system's contract. External
transport details and vendor types must not leak into capability domain or service logic.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| integration-spec | integration-definition | specs/design/integrations/{system}.md | integration | integration-in-scope |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [adapter-isolation](../../features/integration/adapter-isolation.md)
- [compatibility-versioning](../../features/integration/compatibility-versioning.md)
- [contract-and-failure-tests](../../features/integration/contract-and-failure-tests.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [idempotency-and-retries](../../features/integration/idempotency-and-retries.md)
- [integration-spec](../../features/integration/integration-spec.md)
- [ownership-and-mapping](../../features/integration/ownership-and-mapping.md)
- [reconciliation-path](../../features/integration/reconciliation-path.md)
- [secrets-and-timeouts](../../features/integration/secrets-and-timeouts.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

