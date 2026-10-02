---
type: target
id: TARGET-DOCUMENTATION
title: Documentation and Evidence Target Profile
applies_when:
  - a work creates or modifies docs, user guide sections, screenshots, API docs, diagrams, or release notes
  - a work implements or changes a capability or feature (document the implemented scope)
---

# Documentation and Evidence Target Profile

## Purpose

Documentation should explain the implemented/reconciled system and provide evidence of verification.

## Outputs

The artifacts a work loading this target must produce. The verifier reads this
(authoritative) list and checks the work's manifest contains each. `perEach` names
the spec set that enumerates instances (from specs — never the work); `when` gates
applicability.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| capability-doc | capability-documentation | docs/capabilities/{cap}.md | business-capability | always |
| use-case-user-guide | capability-documentation | app/docs/user-guide.md (section per use case) | use-case | web-ui |
| user-guide | user-instructions | app/docs/user-guide.md | — | web-ui |
| operations-guide | operator-instructions | app/docs/operations-guide.md | — | deployment |
| erd | data-model-diagram | docs/diagrams/erd.md | — | data-model-in-scope |
| nav-diagram | navigation-diagram | docs/diagrams/navigation.md | — | web-ui |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [Documentation (Meta-model)](../../metamodel/documentation.md)
- [capability-vertical-slices](../../features/server/capability-vertical-slices.md)
- [Release Notes (Meta-model)](../../metamodel/work/release-notes.md)
- [Code Coverage (Meta-model)](../../metamodel/evidence/code-coverage.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [Logical Data Model Diagram (Meta-model)](../../metamodel/requirements/logical-data-model-diagram.md)
- [Evidence Package (Meta-model)](../../metamodel/evidence/evidence-package.md)
- [Navigation Diagram (Meta-model)](../../metamodel/design/navigation-diagram.md)
- [production-runtime](../../features/deployment/production-runtime.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

