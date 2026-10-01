---
type: target
id: TARGET-DOCUMENTATION
title: Documentation and Evidence Target Profile
applies_when:
  - a work creates or modifies docs, walkthroughs, screenshots, API docs, diagrams, or release notes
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
| use-case-walkthrough | capability-documentation | docs/walkthroughs/{slug}.md | use-case | web-ui |
| user-guide | user-instructions | docs/user-guide.md | — | web-ui |
| operator-guide | operator-instructions | docs/operator-guide.md | — | deployment |
| erd | data-model-diagram | docs/diagrams/erd.md | — | data-model-in-scope |
| nav-diagram | navigation-diagram | docs/diagrams/navigation.md | — | web-ui |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [production-runtime](../../features/deployment/production-runtime.md)
- [capability-docs](../../features/documentation/capability-docs.md)
- [change-rationale](../../features/documentation/change-rationale.md)
- [changelog](../../features/documentation/changelog.md)
- [code-coverage-matrix](../../features/documentation/code-coverage-matrix.md)
- [erd-diagram](../../features/documentation/erd-diagram.md)
- [evidence-attachment](../../features/documentation/evidence-attachment.md)
- [navigation-diagram](../../features/documentation/navigation-diagram.md)
- [operator-guide](../../features/documentation/operator-guide.md)
- [release-notes](../../features/documentation/release-notes.md)
- [stale-doc-detection](../../features/documentation/stale-doc-detection.md)
- [user-guide](../../features/documentation/user-guide.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [semantic-references](../../features/method/semantic-references.md)
- [capability-vertical-slices](../../features/server/capability-vertical-slices.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.
