---
type: target
id: TARGET-API
title: API Target Profile
applies_when:
  - a work creates or modifies backend/API endpoints
  - a capability declares or changes an API boundary
requires:
  - testing
  - documentation
---

# API Target Profile

## Purpose

APIs are the integration boundary for capabilities.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| route | api-endpoint-implementation | src/server/{cap}/{Cap}Routes.{srcExt} | business-capability | always |
| service | business-logic-implementation | src/server/{cap}/{Cap}Service.{srcExt} | business-capability | always |
| types | api-type-contract | src/server/{cap}/{Cap}Types.{srcExt} | business-capability | always |
| rule-enforcement | rule-enforcement-implementation | src/server/{cap}/{Cap}Service.{srcExt} (validation) | business-rule | always |
| shared-infra | shared-source-boundary | src/server/shared/ | — | always |
| auth-endpoint | authentication-boundary | src/server/shared/auth/ (login/logout route) | — | auth-in-scope |
| openapi-contract | _(target-native)_ | openapi.yaml | — | always |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [app-start-contract](../../features/server/app-start-contract.md)
- [authentication](../../features/architecture/authentication.md)
- [base-path-routing](../../features/web-ui/base-path-routing.md)
- [boundary-validation](../../features/server/boundary-validation.md)
- [business-rule-responses](../../features/api/business-rule-responses.md)
- [capability-api-boundary](../../features/api/capability-api-boundary.md)
- [endpoint-contracts](../../features/api/endpoint-contracts.md)
- [env-contract](../../features/server/env-contract.md)
- [openapi-contract](../../features/api/openapi-contract.md)
- [optimistic-locking](../../features/persistence/optimistic-locking.md)
- [reference-display](../../features/web-ui/reference-display.md)
- [request-response-validation](../../features/api/request-response-validation.md)
- [shared-access-enforcer](../../features/architecture/shared-access-enforcer.md)
- [status-code-discipline](../../features/api/status-code-discipline.md)
- [test-correlation-id](../../features/testing/test-correlation-id.md)
- [thin-routes-fat-services](../../features/server/thin-routes-fat-services.md)
- [user-identity](../../features/architecture/user-identity.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

