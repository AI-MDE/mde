---
type: target
id: TARGET-SERVER
title: Source Generation Target Profile
applies_when:
  - a work creates or modifies application source code
  - a work generates implementation files from Specs, page specs, UI catalog, or business rules
requires:
  - testing
  - documentation
---

# Source Generation Target Profile

## Purpose

Generated source must be useful, traceable, and maintainable. It must not be placeholder-heavy code that only appears to satisfy the command.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| capability-slice | capability-source-boundary | src/server/{cap}/ | business-capability | always |
| shared-module | shared-source-boundary | src/server/shared/ | — | always |
| app-entry | application-entrypoint | src/server/index.{srcExt} | — | always |
| auth-boundary | authentication-boundary | src/server/shared/auth/ | — | auth-in-scope |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [app-runtime-scripts](../../features/server/app-runtime-scripts.md)
- [app-start-contract](../../features/server/app-start-contract.md)
- [audit-history](../../features/persistence/audit-history.md)
- [authentication](../../features/architecture/authentication.md)
- [boundary-validation](../../features/server/boundary-validation.md)
- [capability-vertical-slices](../../features/server/capability-vertical-slices.md)
- [context-propagation](../../features/architecture/context-propagation.md)
- [cross-cutting-concerns](../../features/architecture/cross-cutting-concerns.md)
- [dependency-resolution](../../features/testing/dependency-resolution.md)
- [env-contract](../../features/server/env-contract.md)
- [install-dev](../../features/server/install-dev.md)
- [layering-boundaries](../../features/architecture/layering-boundaries.md)
- [logging](../../features/server/logging.md)
- [optimistic-locking](../../features/persistence/optimistic-locking.md)
- [reference-display](../../features/web-ui/reference-display.md)
- [repository-pattern](../../features/architecture/repository-pattern.md)
- [source-trace-header](../../features/server/source-trace-header.md)
- [stack-conformant-source](../../features/server/stack-conformant-source.md)
- [standard-root-operations](../../features/server/standard-root-operations.md)
- [thin-routes-fat-services](../../features/server/thin-routes-fat-services.md)
- [transaction-boundaries](../../features/architecture/transaction-boundaries.md)
- [user-identity](../../features/architecture/user-identity.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

