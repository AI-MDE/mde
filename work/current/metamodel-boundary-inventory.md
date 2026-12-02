# Meta-model boundary: inventory

**For review.** Every type definition in `method/metamodel/`, with what stays as shape and what moves to a Target (or to the Strategy). Nothing has moved yet. Mark up any row that is wrong; the moves then go area by area, each folding that area's Features into the same Targets.

**Rule** ([Shape, not judgment](../../method/metamodel/README.md#shape-not-judgment)): a type definition keeps its definition, **Location**, **Structure**, and **Relationships**. Guidance, rules, maintenance, and checks move to the Target that governs the concept.

**New Target:** `evidence` (Evidence Package, test reports, coverage, architecture review), separate from `testing`. Work concepts' rules go to the Strategy core, since they are about running the work, not about an output.

## Requirements → Target `business-requirements` ✅ done (0.3.13)

| Concept | Stays (shape) | Moves |
|---|---|---|
| [Domain](../../method/metamodel/requirements/model/domain.md) | Structure | Guidance, Checks |
| [Capability](../../method/metamodel/requirements/model/capability.md) | Structure | Guidance, Checks |
| [Entity](../../method/metamodel/requirements/model/entity.md) | Structure | Behavior, Guidance, Checks |
| [Use Case](../../method/metamodel/requirements/behavior/use-case.md) | Structure | Guidance, Business transaction, Checks |
| [Business Rule](../../method/metamodel/requirements/behavior/business-rule.md) | Structure | Guidance, Checks |
| [Role](../../method/metamodel/requirements/model/role.md) | Structure | Guidance, Checks |
| [Workflow](../../method/metamodel/requirements/behavior/workflow.md) | Structure | — |
| [Business Event](../../method/metamodel/requirements/behavior/business-event.md) | Structure | "A state change is not an event" (selection criteria) |
| [Glossary](../../method/metamodel/requirements/model/glossary.md) | Entries | Scope (what to include) |
| Use-case, use-case behavior, logical data model, state-transition diagrams | Owner and location, Content, Representation | Maintain |
| [Requirements README](../../method/metamodel/requirements/README.md) | all (area description) | — |

## Architecture → Target `architecture` ✅ done (0.3.14; its architecture Features folded into `method/architecture/` in 0.3.15)

| Concept | Stays | Moves |
|---|---|---|
| [Architecture](../../method/metamodel/architecture/README.md) | definition, Diagrams (which kinds exist) | "Framework architecture guidance" (how to resolve selections), Guidance, Checks |
| [Architecture Diagram](../../method/metamodel/architecture/diagrams/architecture-diagram.md) | Owner and location, Content, Representation | Maintain |

## Design → Targets `application-design`, `ui-design`, `api-design`, `persistence-design` ✅ done (0.3.16)

| Concept | Stays | Moves | To |
|---|---|---|---|
| [Design](../../method/metamodel/design/README.md) | definition, Independent Design concepts (list), Capability design index (location and structure) | Design knowledge and boundaries, Design activity, Aspect realization, Sample data, Use-case realization, Checks | application-design |
| [Page](../../method/metamodel/design/page.md) | Structure, Composition (Page, Canvas, Panel model) | Guidance, Checks | ui-design |
| [API Contract](../../method/metamodel/design/interfaces/api-contract.md) | Structure | — | |
| [Integration](../../method/metamodel/design/interfaces/integration.md) | Structure | — | |
| [Data Model](../../method/metamodel/design/model/data-model.md) | Structure | Guidance, Checks | persistence-design |
| Interaction, navigation diagrams | Owner and location, Content, Representation | Maintain | application-design, ui-design |
| Physical data model diagram | Owner and location, Content, Representation | Maintain | persistence-design |

## Evidence → new Target `evidence` ✅ done (0.3.17)

| Concept | Stays | Moves |
|---|---|---|
| [Evidence Package](../../method/metamodel/evidence/evidence-package.md) | Content (verdict, provenance, status table, open findings) | Rules, Maintain |
| [Test Report](../../method/metamodel/evidence/test-report.md) | Content | Rules |
| [Test Coverage](../../method/metamodel/evidence/test-coverage.md) | Content | Rules |
| [Code Coverage](../../method/metamodel/evidence/code-coverage.md) | The matrix (rows, columns, cell states), Also in the page, Evidence Package row | Rules |
| [Architecture Review](../../method/metamodel/evidence/architecture-review.md) | Content | Rules |

## Documentation → Target `documentation` ✅ done (0.3.18)

| Concept | Stays | Moves |
|---|---|---|
| [Documentation](../../method/metamodel/shared/documentation.md) | definition, Location, User guide / Operations guide / Admin guide (what each contains) | Rules, Checks |
| [Release Notes](../../method/metamodel/work/progress/release-notes.md) | Content | Guidance, Checks |

## Work → Strategy core ✅ done (0.3.18)

| Concept | Stays | Moves |
|---|---|---|
| [Finding](../../method/metamodel/work/feedback/finding.md) | Form (summary table, sections, severity, disposition) | Rules |
| [Questions](../../method/metamodel/work/progress/questions.md) | Format, its example | Use |
| [Verification](../../method/metamodel/work/verification.md) | — (removed: it is all judgment) | Rule verification, Use-case verification, Gap handling → Target `application-design` (they check that requirements and design are complete) |
| Goal, Current Work, Status, Strategy | all | — |

## Strategy stage files → Targets

The Strategy keeps only control and rigor. Its guidance moves:

| Strategy file | Moves | To |
|---|---|---|
| [design.md](../../method/strategy/design.md) | What design does; Decisions and traceability | application-design |
| [testing.md](../../method/strategy/testing.md) | Always (commands, never weaken a test); Behavioral testing (Cucumber, screenshots, reports) | testing |
| [build-frontend.md](../../method/strategy/build-frontend.md) | Pages invoke declared operations; update the user guide | web-ui, documentation |

## Not concepts (no change)

`metamodel/README.md` (the contract), `okf.md`, `overview.md`, `index.md`, `diagram.md` (base type: Kinds), `aspect.md`.

## Decided

1. Entity "Behavior" is judgment: it moves to `business-requirements`.
2. Design "Design knowledge and boundaries" is judgment: it moves to `application-design`.
3. Verification is removed as a concept; all of it moves to `application-design`.
