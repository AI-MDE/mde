---
type: target
id: TARGET-DEPLOYMENT
title: Deployment Target Profile
applies_when:
  - a work creates or changes how the application is containerized, orchestrated, or deployed to an environment
  - a work adds or changes container images, orchestration manifests, or cloud/deploy configuration
---

# Deployment Target Profile

## Purpose

The application must be **runnable in a target environment by a repeatable, documented path** —
not by undocumented manual steps. Deployment concerns (containerization, orchestration, cloud
provisioning) are explicit, reproducible, and consistent with the project's stack and standard
root operations.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| deploy-config | _(target-native)_ | deploy/ | — | always |
| operations-guide | operator-instructions | app/docs/operations-guide.md | — | always |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [apache-folder-deploy](../../features/deployment/apache-folder-deploy.md)
- [cloud-deployment](../../features/deployment/cloud-deployment.md)
- [containerization](../../features/deployment/containerization.md)
- [orchestration](../../features/deployment/orchestration.md)
- [production-runtime](../../features/deployment/production-runtime.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

