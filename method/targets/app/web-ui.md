---
type: target
id: TARGET-WEB-UI
title: Web UI Target Profile
applies_when:
  - a work creates or modifies UI, prototypes, or frontend source
requires:
  - testing
  - documentation
---

# Web UI Target Profile

## Purpose

**You are the builder.** What follows names what a good UI must achieve — **functional, usable,
consistent** — and fences off the ways it breaks. Guidance ("follow good practice, avoiding …")
is yours to reason from; only **"must / is a defect"** statements are hard guardrails. Build the
design well within these fences — the rules constrain, they do not dictate. (MDE strategy: the AI
drives design; the method fences it.)

UI must implement page specs and UI catalog entries, not generic screens.

There is **one** UI artifact — the **live page** (React/Vite source under
`src/web/src/pages/<page>.tsx`). MDE does **not** use a separate hand-built HTML mock-up
tier; a prototype is the *same live page* rendered against a fake JSON API (see the
[Prototyping target](prototyping.md)). The behavioural and operational expectations below
apply to that live page.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream
concept each output is produced for (here: `web-page` = a page spec; `entity-operation` = a
CRUD/lifecycle op). The verifier checks the work's manifest produced each mandated output, one per
scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| page | ui-page-implementation | src/web/src/pages/{page}.{webExt} | web-page | always |
| page-screenshot | ui-visual-evidence | reports/evidence/screenshots/{page}.png | web-page | always |
| operation-panel | ui-operation-surface | src/web/src/pages/{page}.{webExt} (part rendering {entity}.{op}) | entity-operation | always |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [actionable-controls](../../features/web-ui/actionable-controls.md)
- [annotations](../../features/prototyping/annotations.md)
- [app-start-contract](../../features/server/app-start-contract.md)
- [authentication](../../features/architecture/authentication.md)
- [base-path-routing](../../features/web-ui/base-path-routing.md)
- [carbon-ui-profile](../../features/web-ui/carbon-ui-profile.md)
- [data-source-switch](../../features/prototyping/data-source-switch.md)
- [date-display-format](../../features/web-ui/date-display-format.md)
- [design-system-styling](../../features/web-ui/design-system-styling.md)
- [dev-login-page](../../features/web-ui/dev-login-page.md)
- [env-contract](../../features/server/env-contract.md)
- [governed-values-from-specs](../../features/web-ui/governed-values-from-specs.md)
- [guided-workflows](../../features/prototyping/guided-workflows.md)
- [lifecycle-transition-control](../../features/web-ui/lifecycle-transition-control.md)
- [live-page-navigation](../../features/web-ui/live-page-navigation.md)
- [model-derived-data-pipeline](../../features/prototyping/model-derived-data-pipeline.md)
- [object-info-metadata](../../features/web-ui/object-info-metadata.md)
- [operation-coverage](../../features/ui-shared/operation-coverage.md)
- [operations-against-data](../../features/web-ui/operations-against-data.md)
- [page-composition](../../features/ui-design/page-composition.md)
- [page-spec](../../features/ui-design/page-spec.md)
- [real-dataset](../../features/web-ui/real-dataset.md)
- [reference-display](../../features/web-ui/reference-display.md)
- [role-switcher](../../features/prototyping/role-switcher.md)
- [row-selection-affordance](../../features/web-ui/row-selection-affordance.md)
- [shared-access-enforcer](../../features/architecture/shared-access-enforcer.md)
- [single-tier-live-page](../../features/web-ui/single-tier-live-page.md)
- [stable-selectors](../../features/web-ui/stable-selectors.md)
- [ui-catalog](../../features/ui-design/ui-catalog.md)
- [ui-patterns](../../features/ui-design/ui-patterns.md)
- [ui-screenshots](../../features/testing/ui-screenshots.md)
- [ui-states](../../features/web-ui/ui-states.md)
- [user-profile-header](../../features/web-ui/user-profile-header.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

