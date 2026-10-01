---
type: target
id: TARGET-BUSINESS-REQUIREMENTS
title: Business Requirements Target Profile
applies_when:
  - a work performs business analysis
  - a work defines or refines requirements
  - a work defines capabilities, business rules, actors, entities, or use cases
  - a work imports or reconciles upstream/Business Specs
---

# Business Requirements Target Profile

## Purpose

Business requirements describe what the business needs and how the application should support those needs at a business level.

They should be clear enough to drive design, page specs, use cases, business rules, prototypes, implementation work, and tests.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| capability-overview | capability-definition | specs/requirements/capabilities/{cap}/overview.md | business-capability | always |
| entity-spec | entity-definition | specs/requirements/entities/{entity}.md | entity | always |
| use-case-spec | use-case-definition | specs/requirements/capabilities/{cap}/use-cases/{uc}.md | use-case | always |
| business-rule-spec | business-rule-definition | specs/requirements/capabilities/{cap}/business-rules/{rule}.md | business-rule | always |
| business-event-spec | business-event-definition | specs/requirements/entities/{entity}/events/{event}.md | business-event | business-events |
| role-spec | role-definition | specs/requirements/roles/{role}.md | role | always |
| use-case-behavior-diagram | use-case-diagram | docs/diagrams/use-cases/{uc}.svg | use-case | always |
| business-overview | business-scope-definition | specs/requirements/business-overview.md | — | always |
| glossary | domain-vocabulary | specs/requirements/glossary.md | — | always |

`work/current/questions.md` is not listed here — business questions live in the work's own `work/current/discussion.md`, the core work artifact every work already keeps (the selected Strategy), not a separate business-requirements output.

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [actor-and-role-model](../../features/business-requirements/actor-and-role-model.md)
- [business-event-catalogue](../../features/business-requirements/business-event-catalogue.md)
- [business-rule-catalogue](../../features/business-requirements/business-rule-catalogue.md)
- [business-scope](../../features/business-requirements/business-scope.md)
- [business-transaction-analysis](../../features/business-requirements/business-transaction-analysis.md)
- [capability-definition](../../features/business-requirements/capability-definition.md)
- [entity-model](../../features/business-requirements/entity-model.md)
- [entity-operations-and-access](../../features/business-requirements/entity-operations-and-access.md)
- [glossary](../../features/business-requirements/glossary.md)
- [open-questions-tracking](../../features/business-requirements/open-questions-tracking.md)
- [state-transition-diagram](../../features/business-requirements/state-transition-diagram.md)
- [use-case-behavior-diagram](../../features/business-requirements/use-case-behavior-diagram.md)
- [use-case-catalogue](../../features/business-requirements/use-case-catalogue.md)
- [usecase-actor-diagram](../../features/business-requirements/usecase-actor-diagram.md)
- [erd-diagram](../../features/documentation/erd-diagram.md)
- [semantic-references](../../features/method/semantic-references.md)
- [governed-values-from-specs](../../features/web-ui/governed-values-from-specs.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.
