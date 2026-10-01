---
type: target
id: TARGET-UI-DESIGN
title: UI Design Target Profile
applies_when:
  - a work designs pages, page composition, or the UI catalog
  - a work designs navigation or how required operations are covered by the UI
---

# UI Design Target Profile

## Purpose

**You are the designer.** This target names what a good UI must achieve — a **functional,
usable, consistent** application — and fences off the ways it breaks. Guidance ("follow good
practice, avoiding …") is yours to reason from and adapt to the case; only **"must / is a
defect"** statements are hard guardrails. Design the pages yourself, within these fences — do not
wait to be handed a layout or pattern. (MDE strategy: the AI drives design; the method fences it.)

UI Design specifies the application's pages — their composition (Page/Canvas/Panel), the page/pattern catalog, navigation, and operation coverage — as Design Specs the team builds the UI from. It is the design counterpart of the Web UI (implementation) target.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| page-spec | page-definition | specs/design/pages/{page}.md | web-page | always |
| ui-catalog | ui-inventory | specs/design/ui-catalog.md | — | always |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [business-transaction-analysis](../../features/business-requirements/business-transaction-analysis.md)
- [carbon-ui-profile](../../features/web-ui/carbon-ui-profile.md)
- [live-page-navigation](../../features/web-ui/live-page-navigation.md)
- [object-info-metadata](../../features/web-ui/object-info-metadata.md)
- [operation-coverage](../../features/ui-shared/operation-coverage.md)
- [page-composition](../../features/ui-design/page-composition.md)
- [page-defaulting](../../features/ui-design/page-defaulting.md)
- [page-spec](../../features/ui-design/page-spec.md)
- [required-operation-ui-coverage](../../features/testing/required-operation-ui-coverage.md)
- [single-tier-live-page](../../features/web-ui/single-tier-live-page.md)
- [ui-catalog](../../features/ui-design/ui-catalog.md)
- [ui-patterns](../../features/ui-design/ui-patterns.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

