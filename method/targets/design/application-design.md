---
type: target
id: TARGET-APPLICATION-DESIGN
title: Application Design Target Profile
applies_when:
  - a work designs the application as a whole (architecture, capability composition, cross-cutting decisions)
  - a work designs a capability before or alongside implementation
  - a work records significant design decisions or traceability to business specs
  - a work selects or records the application technology stack
  - a work designs an external integration
inputs:
  - user: technology stack selection
---

# Application Design Target Profile

## Purpose

Application Design turns Business Specs into the whole-application design the team builds from — architecture, capability composition, technology stack, and cross-cutting design decisions — without being source code. The per-concern facets (API, persistence, UI) have their own design targets; this target owns the general, application-wide design that ties them together.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| capability-design | capability-design-definition | specs/design/capabilities/{cap}/overview.md | business-capability | design-in-scope |
| tech-stack | technology-selection | specs/technology/overview.md | — | design-in-scope |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [architecture-design](../../features/application-design/architecture-design.md)
- [capability-design](../../features/application-design/capability-design.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [data-source-switch](../../features/prototyping/data-source-switch.md)
- [design-decisions-log](../../features/application-design/design-decisions-log.md)
- [integration-spec](../../features/integration/integration-spec.md)
- [meaningful-seed-data](../../features/persistence/meaningful-seed-data.md)
- [model-derived-data-pipeline](../../features/prototyping/model-derived-data-pipeline.md)
- [production-runtime](../../features/deployment/production-runtime.md)
- [standard-root-operations](../../features/server/standard-root-operations.md)
- [tech-stack-selection](../../features/application-design/tech-stack-selection.md)
- [traceability-to-business-specs](../../features/application-design/traceability-to-business-specs.md)
- [use-case-realization](../../features/application-design/use-case-realization.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

