# Feature catalog cleanup — proposal

Proposed follow-up to [feature-cleanup.md](feature-cleanup.md). That pass made all 130 definitions consistent and kept every one. This one proposes which to **keep, merge, drop or summarize**, so the catalog is small enough to hand to an agent as instructions. Nothing has been changed yet; this is for review.

## Status

- **Done:** the 23 Features marked "Meta-model owns it" were folded into their concepts (guidance and checks moved into the concept, the Canvas/Panel composition model into the Page concept) and removed; Target and verification-view links now point to the owning concepts. 107 Features remain.
- **Done:** the Meta-model is organized in area folders (requirements, architecture, design, work, evidence), and the evidence area defines Evidence, Evidence Package, Test Report, Test Coverage, Code Coverage, Documentation, Architecture Review, and Finding.
- **Next candidates:** the evidence-related Features below can fold into the new evidence concepts in the same way: captured-command-output, use-case-execution-report, static-vs-executable-classification, evidence-attachment, ui-screenshots, test-correlation-id, build-and-regression (Test Report); operation-coverage, required-operation-ui-coverage, code-coverage-matrix (Test Coverage); coverage-threshold (Code Coverage); user-guide, operator-guide, capability-docs (Documentation).

## Summary

- **130 → 40 Features**, plus a one-page **Engineering checklist**, and one Strategy line for when an agent changes the Method. 14 of the kept Features are conditional: an agent loads them only when their condition is selected.
- **Size today:** 314 KB (~80k tokens). Dropping or folding away the 36 Features below removes 93 KB outright; merging 56 more into keepers should roughly halve what remains.
- **The biggest duplication is with the Meta-model, not between Features.** 23 Features restate concepts the Meta-model owns (entity, use case, role, capability, domain, business rule, page, questions, the diagram kinds). The Features README itself says "the current Meta-model defines concept meaning and structure", so those Features should go and any useful check should move into the concept.
- **"Obvious" is not safe to drop.** hrDemo's builder missed several "obvious" ones (an undeclared dependency, empty states, test selectors, a hard-coded secret fallback, raw dates). The proposal therefore turns 8 generic ones into one-line rules in an Engineering checklist instead of deleting them; one line costs almost nothing and still gets checked.

| Action | Count | Meaning |
|---|---|---|
| Keep | 18 | Keep as is (some conditional) |
| Keeper | 20 + 2 new | Keep and absorb the merged ones |
| Merge | 56 | Fold into a keeper |
| Meta-model owns it | 23 | Drop; move any useful check into the concept |
| Strategy owns it | 1 | Drop |
| Engineering checklist | 8 | Drop the file; one line in the checklist |
| Method change | 4 | One Strategy line plus the Method contract test |
| Decide | 0 | Needs a decision first |

## Open: what to do with Features

Not decided yet. The options are: **A.** remove them and do without; **B.** reference the relevant ones from Requirements and Design; **C.** compile them into Targets and reference Targets from the Strategy. The dispositions below (keep, merge, drop) say which content is worth carrying forward under any option: under A it has to land in the Meta-model, the Engineering checklist, or `mde verify`; under B or C the kept Features are what gets referenced or compiled.

## Decisions

1. **Diagram format — resolved.** Diagrams live in `docs/diagrams/` (views, not Specs). The data models (ERD, PDM) and use-case behavior diagrams are Graphviz DOT rendered to SVG with `mde render-diagrams`; the others are Mermaid in their Markdown page. The Meta-model diagram kinds follow this.
2. **Missing Meta-model concepts — resolved.** Added Glossary, Business Event, Navigation Diagram and Use-Case Behavior Diagram; the matching Features are now owned by the Meta-model.
3. **Tools — resolved.** `mde render-diagrams` (native Graphviz or bundled WASM) and `mde verify` (runs the app's `mde:build` and `mde:test`, keeps UTF-8 logs and a summary in `work/current/verification/`, checks diagrams are current) exist. The `mde:` script roles are restored in `app-runtime-scripts`, and evidence paths across Features and Targets now point to `work/current/verification/logs/`.
4. **Strategy overlap in testing — open, after this cycle.**

## Method maintenance

The agent may change the Method itself (a Strategy, a command, a Meta-model concept, a Feature). Under the single-Strategy direction this needs no separate Strategy: the change is allowed, committed like any step, and tracked afterwards by the Method baseline and `mde update-app`, which reports every file changed in the application's copy. What the four Method-maintenance Features asked for becomes one line in the Strategy ("if you change the Method, keep its references consistent and say so in the commit") plus the Method contract test, which `mde verify` can run. Absorbed: `commands-stay-target-agnostic`, `incoming-file-pipeline`, `method-internal-consistency`, `reference-doc-reconciliation`.

## Resulting Features

- **`actionable-controls`** — Working UI: controls, operations on data, live navigation.
  absorbs: `live-page-navigation`, `operations-against-data`
- **`capability-slices`** — Slices + layering; keeps the MDE operation markers.
  absorbs: `capability-api-boundary`, `capability-vertical-slices`, `layering-boundaries`
- **`change-rationale`** — Change docs: rationale, changelog, release notes, stale docs.
  absorbs: `changelog`, `release-notes`, `stale-doc-detection`
- **`context-propagation`** — Request context and identity.
  absorbs: `cross-cutting-concerns`, `user-identity`
- **`design-system-styling`** — UI profile and patterns.
  absorbs: `carbon-ui-profile`, `ui-patterns`
- **`dev-login-page`** — Login, profile header, role switcher; trim (9 KB).
  absorbs: `role-switcher`, `user-profile-header`
- **`endpoint-contracts`** — API contracts: explicit shapes, deterministic validation, status codes.
  absorbs: `boundary-validation`, `request-response-validation`, `status-code-discipline`
- **`integration-resilience`** (new) (conditional) — Retries/idempotency, timeouts/secrets, reconciliation, contract and failure tests (when an external system is in scope).
  absorbs: `contract-and-failure-tests`, `idempotency-and-retries`, `reconciliation-path`, `secrets-and-timeouts`
- **`integration-spec`** (conditional) — When an external system is in scope.
  absorbs: `adapter-isolation`, `compatibility-versioning`, `ownership-and-mapping`
- **`meaningful-seed-data`** — Sample data (absorbs model-derived pipeline, real dataset).
  absorbs: `model-derived-data-pipeline`, `real-dataset`
- **`operation-coverage`** — Operation coverage across design, UI and the coverage matrix.
  absorbs: `code-coverage-matrix`, `required-operation-ui-coverage`
- **`production-runtime`** (conditional) — When the app is deployed.
  absorbs: `apache-folder-deploy`, `cloud-deployment`, `containerization`, `orchestration`
- **`reference-display`** — Data display: references, dates, governed values, object metadata.
  absorbs: `date-display-format`, `governed-values-from-specs`, `object-info-metadata`
- **`single-tier-live-page`** (conditional) — Prototyping: one live page implementation, switchable data source.
  absorbs: `data-source-switch`
- **`standard-root-operations`** — Install, start, build, test and health operations.
  absorbs: `app-runtime-scripts`, `app-start-contract`, `build-and-regression`, `install-dev`
- **`storage-view-model`** — Schema and Storage View.
  absorbs: `constraints-and-keys`, `schema-from-entities`
- **`test-scenarios`** — Behavioral tests: scenarios, style by layer, Gherkin, step adapters.
  absorbs: `gherkin-traceability`, `test-style-by-layer`, `use-case-step-adapter`
- **`traceability-to-business-specs`** — Traceability (absorbs source-trace-header, semantic-references).
  absorbs: `semantic-references`, `source-trace-header`
- **`ui-catalog`** — Panel inventory is MDE-specific.
  absorbs: `page-defaulting`
- **`user-guide`** — End-user docs.
  absorbs: `capability-docs`
- **`verification-evidence`** (new) — Evidence: captured output, honest classification, execution report, screenshots, correlation ids.
  absorbs: `captured-command-output`, `evidence-attachment`, `static-vs-executable-classification`, `test-correlation-id`, `ui-screenshots`, `use-case-execution-report`
- **`versioned-migrations`** — Migrations plus runnable migrate/seed.
  absorbs: `runnable-migrate-seed`

Kept as is: `annotations` (conditional), `audit-history` (conditional), `authentication` (conditional), `base-path-routing` (conditional), `business-event-recording` (conditional), `business-rule-responses`, `business-transaction-analysis`, `coverage-threshold` (conditional), `data-conversion` (conditional), `env-contract`, `guided-workflows` (conditional), `lifecycle-transition-control`, `logging`, `openapi-contract` (conditional), `operator-guide` (conditional), `optimistic-locking` (conditional), `persistence-integration-test`, `shared-access-enforcer`.

Pending decision: .

## Engineering checklist (draft)

Short, always-on rules an agent applies to any code it writes, under any Strategy. Each replaces a Feature file. Proposed home: one file referenced from `bootstrap.md`.

- Declare every dependency you import; nothing may resolve only through hoisting. (`dependency-resolution`)
- Follow the declared stack and conventions; mark any placeholder code and confirm or defer it. (`stack-conformant-source`)
- Keep routes and pages thin: business behavior in services, data access in repositories. (`thin-routes-fat-services`, `repository-pattern`)
- A use case that writes more than once commits all or nothing. (`transaction-boundaries`)
- Every page handles empty, loading, error and success states. (`ui-states`)
- Important elements carry stable selectors or accessible labels. (`stable-selectors`)
- Selectable rows show hover and selected states. (`row-selection-affordance`, advisory)

## Full disposition

### Keep (18)

Kept as they are.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `api/business-rule-responses` | 3 KB |  | Rule id in the error body is MDE-specific; hrDemo missed it. |
| `api/openapi-contract` | 3 KB | conditional | Only when OpenAPI is selected. |
| `architecture/authentication` | 2 KB | conditional | When authentication is required. |
| `architecture/business-event-recording` | 8 KB | conditional | When business events are declared. |
| `architecture/shared-access-enforcer` | 1 KB |  | Enforcement at every entry point is easy to miss. |
| `business-requirements/business-transaction-analysis` | 7 KB |  | Review technique, not obvious; trim (7 KB). |
| `documentation/operator-guide` | 2 KB | conditional | When a deployment target is in scope. |
| `integration/data-conversion` | 5 KB | conditional | Distinct activity; when a data migration is in scope. |
| `persistence/audit-history` | 2 KB | conditional | When the business needs who-changed-what. |
| `persistence/optimistic-locking` | 3 KB | conditional | When entities are edited concurrently; hrDemo missed it. |
| `persistence/persistence-integration-test` | 4 KB |  | Real-schema test, not obvious. |
| `prototyping/annotations` | 5 KB | conditional | Workbench prototyping only; drop the "copied library" assumption. |
| `prototyping/guided-workflows` | 2 KB | conditional | When workflow stages are defined. |
| `server/env-contract` | 1 KB |  | hrDemo missed .env.example and had a hard-coded secret fallback. |
| `server/logging` | 5 KB |  | hrDemo had none. |
| `testing/coverage-threshold` | 1 KB | conditional | When a threshold is adopted. |
| `web-ui/base-path-routing` | 6 KB | conditional | When a base path is selected. |
| `web-ui/lifecycle-transition-control` | 4 KB |  | hrDemo had an unconfirmed cascading deactivate. |

### Keepers (20)

Kept, each absorbing the merged Features listed under Resulting Features.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `api/endpoint-contracts` | 1 KB |  | API contracts: explicit shapes, deterministic validation, status codes. |
| `application-design/traceability-to-business-specs` | 4 KB |  | Traceability (absorbs source-trace-header, semantic-references). |
| `architecture/capability-slices` | 1 KB |  | Slices + layering; keeps the MDE operation markers. |
| `architecture/context-propagation` | 3 KB |  | Request context and identity. |
| `deployment/production-runtime` | 4 KB | conditional | When the app is deployed. |
| `documentation/change-rationale` | 1 KB |  | Change docs: rationale, changelog, release notes, stale docs. |
| `documentation/user-guide` | 2 KB |  | End-user docs. |
| `integration/integration-spec` | 2 KB | conditional | When an external system is in scope. |
| `persistence/meaningful-seed-data` | 1 KB |  | Sample data (absorbs model-derived pipeline, real dataset). |
| `persistence/storage-view-model` | 1 KB |  | Schema and Storage View. |
| `persistence/versioned-migrations` | 1 KB |  | Migrations plus runnable migrate/seed. |
| `server/standard-root-operations` | 1 KB |  | Install, start, build, test and health operations. |
| `testing/test-scenarios` | 1 KB |  | Behavioral tests: scenarios, style by layer, Gherkin, step adapters. |
| `ui-design/ui-catalog` | 3 KB |  | Panel inventory is MDE-specific. |
| `ui-shared/operation-coverage` | 2 KB |  | Operation coverage across design, UI and the coverage matrix. |
| `web-ui/actionable-controls` | 5 KB |  | Working UI: controls, operations on data, live navigation. |
| `web-ui/design-system-styling` | 2 KB |  | UI profile and patterns. |
| `web-ui/dev-login-page` | 9 KB |  | Login, profile header, role switcher; trim (9 KB). |
| `web-ui/reference-display` | 6 KB |  | Data display: references, dates, governed values, object metadata. |
| `web-ui/single-tier-live-page` | 1 KB | conditional | Prototyping: one live page implementation, switchable data source. |

### Merge (56)

Folded into the keeper named.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `api/capability-api-boundary` | 4 KB | capability-slices | Route-per-operation coverage moves with the slice rules. |
| `api/request-response-validation` | 1 KB | endpoint-contracts |  |
| `api/status-code-discipline` | 1 KB | endpoint-contracts |  |
| `architecture/cross-cutting-concerns` | 3 KB | context-propagation |  |
| `architecture/layering-boundaries` | 2 KB | capability-slices |  |
| `architecture/user-identity` | 3 KB | context-propagation |  |
| `deployment/apache-folder-deploy` | 3 KB | production-runtime | As a per-mechanism section, loaded only when selected. |
| `deployment/cloud-deployment` | 2 KB | production-runtime |  |
| `deployment/containerization` | 2 KB | production-runtime |  |
| `deployment/orchestration` | 2 KB | production-runtime |  |
| `documentation/capability-docs` | 3 KB | user-guide |  |
| `documentation/changelog` | 1 KB | change-rationale | Empty Checks. |
| `documentation/code-coverage-matrix` | 1 KB | operation-coverage |  |
| `documentation/evidence-attachment` | 1 KB | verification-evidence |  |
| `documentation/release-notes` | 1 KB | change-rationale | Empty Checks. |
| `documentation/stale-doc-detection` | 1 KB | change-rationale |  |
| `integration/adapter-isolation` | 1 KB | integration-spec |  |
| `integration/compatibility-versioning` | 1 KB | integration-spec |  |
| `integration/contract-and-failure-tests` | 1 KB | integration-resilience |  |
| `integration/idempotency-and-retries` | 1 KB | integration-resilience |  |
| `integration/ownership-and-mapping` | 1 KB | integration-spec |  |
| `integration/reconciliation-path` | 1 KB | integration-resilience |  |
| `integration/secrets-and-timeouts` | 1 KB | integration-resilience |  |
| `method/semantic-references` | 1 KB | traceability-to-business-specs |  |
| `persistence/constraints-and-keys` | 1 KB | storage-view-model |  |
| `persistence/runnable-migrate-seed` | 2 KB | versioned-migrations |  |
| `persistence/schema-from-entities` | 2 KB | storage-view-model |  |
| `prototyping/data-source-switch` | 1 KB | single-tier-live-page |  |
| `prototyping/model-derived-data-pipeline` | 1 KB | meaningful-seed-data |  |
| `prototyping/role-switcher` | 2 KB | dev-login-page |  |
| `run-app/build-and-regression` | 2 KB | standard-root-operations | Remove the nonexistent mde:build / build.log dependency. |
| `server/app-runtime-scripts` | 2 KB | standard-root-operations |  |
| `server/app-start-contract` | 2 KB | standard-root-operations |  |
| `server/boundary-validation` | 1 KB | endpoint-contracts |  |
| `server/capability-vertical-slices` | 5 KB | capability-slices | Its MDE operation markers are the part to keep. |
| `server/install-dev` | 7 KB | standard-root-operations | Drop the smokescreen-log tooling assumption. |
| `server/source-trace-header` | 1 KB | traceability-to-business-specs |  |
| `testing/captured-command-output` | 3 KB | verification-evidence |  |
| `testing/gherkin-traceability` | 2 KB | test-scenarios |  |
| `testing/required-operation-ui-coverage` | 6 KB | operation-coverage |  |
| `testing/static-vs-executable-classification` | 1 KB | verification-evidence |  |
| `testing/test-correlation-id` | 1 KB | verification-evidence | As a conditional section. |
| `testing/test-style-by-layer` | 1 KB | test-scenarios |  |
| `testing/ui-screenshots` | 1 KB | verification-evidence |  |
| `testing/use-case-execution-report` | 1 KB | verification-evidence |  |
| `testing/use-case-step-adapter` | 1 KB | test-scenarios |  |
| `ui-design/page-defaulting` | 1 KB | ui-catalog |  |
| `ui-design/ui-patterns` | 5 KB | design-system-styling |  |
| `web-ui/carbon-ui-profile` | 1 KB | design-system-styling | As a conditional section when Carbon is selected. |
| `web-ui/date-display-format` | 3 KB | reference-display | hrDemo showed raw date strings. |
| `web-ui/governed-values-from-specs` | 1 KB | reference-display |  |
| `web-ui/live-page-navigation` | 2 KB | actionable-controls |  |
| `web-ui/object-info-metadata` | 1 KB | reference-display |  |
| `web-ui/operations-against-data` | 2 KB | actionable-controls |  |
| `web-ui/real-dataset` | 1 KB | meaningful-seed-data |  |
| `web-ui/user-profile-header` | 3 KB | dev-login-page |  |

### Owned by the Meta-model (23)

Dropped; move any check worth keeping into the named concept.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `application-design/architecture-design` | 2 KB | architecture.md, design.md | Restates the Architecture and Design concepts. |
| `application-design/capability-design` | 3 KB | capability.md, design.md |  |
| `application-design/tech-stack-selection` | 1 KB | architecture.md (resolve selections) | Empty Checks; duplicates "resolve selections into Specs". |
| `application-design/use-case-realization` | 1 KB | design.md | The Design activity definition covers realization. |
| `architecture/architecture-diagram` | 2 KB | architecture-diagram.md | Diagram kind now defined in the Meta-model. |
| `architecture/interaction-diagrams` | 2 KB | interaction-diagram.md |  |
| `business-requirements/actor-and-role-model` | 3 KB | role.md |  |
| `business-requirements/business-event-catalogue` | 6 KB | business-event.md | Concept added this cycle. |
| `business-requirements/business-rule-catalogue` | 2 KB | business-rule.md |  |
| `business-requirements/business-scope` | 1 KB | domain.md |  |
| `business-requirements/capability-definition` | 3 KB | capability.md |  |
| `business-requirements/entity-model` | 2 KB | entity.md |  |
| `business-requirements/entity-operations-and-access` | 2 KB | entity.md |  |
| `business-requirements/glossary` | 3 KB | glossary.md | Concept added this cycle. |
| `business-requirements/open-questions-tracking` | 1 KB | questions.md | Empty Checks; the Questions concept now owns this. |
| `business-requirements/state-transition-diagram` | 3 KB | state-transition-diagram.md |  |
| `business-requirements/use-case-behavior-diagram` | 11 KB | use-case-behavior-diagram.md | Diagram kind added this cycle (DOT rendered to SVG). |
| `business-requirements/use-case-catalogue` | 2 KB | use-case.md |  |
| `business-requirements/usecase-actor-diagram` | 2 KB | use-case-diagram.md |  |
| `documentation/erd-diagram` | 8 KB | logical-data-model-diagram.md | The LDM kind now uses DOT rendered to SVG in docs/diagrams/. |
| `documentation/navigation-diagram` | 1 KB | navigation-diagram.md | Diagram kind added this cycle. |
| `ui-design/page-composition` | 14 KB | page.md | Largest file (14 KB); the composition model belongs in the Page concept. |
| `ui-design/page-spec` | 1 KB | page.md |  |

### Owned by the Strategy (1)

Dropped.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `application-design/design-decisions-log` | 1 KB | Design control | Both Strategies already require recording realization decisions in Specs and alternatives in Work. |

### Engineering checklist (8)

Dropped as files; each becomes one line in the Engineering checklist.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `architecture/repository-pattern` | 2 KB |  |  |
| `architecture/transaction-boundaries` | 2 KB |  |  |
| `server/stack-conformant-source` | 1 KB |  |  |
| `server/thin-routes-fat-services` | 1 KB |  |  |
| `testing/dependency-resolution` | 1 KB |  | hrDemo missed it (express undeclared). |
| `web-ui/row-selection-affordance` | 2 KB |  | Already advisory only. |
| `web-ui/stable-selectors` | 1 KB |  | hrDemo had 3 in total. |
| `web-ui/ui-states` | 1 KB |  | hrDemo had no empty states. |

### Method change (4)

They govern changing the Method itself, not building an app. See Method maintenance.

| Feature | Size | Into / owner | Note |
|---|---|---|---|
| `method/commands-stay-target-agnostic` | 2 KB |  | Becomes one Strategy line plus the Method contract test. |
| `method/incoming-file-pipeline` | 1 KB |  | Empty Checks today; becomes one Strategy line plus the Method contract test. |
| `method/method-internal-consistency` | 1 KB |  | Empty Checks today; partly enforced by method-contract.test.js. |
| `method/reference-doc-reconciliation` | 1 KB |  | Becomes one Strategy line plus the Method contract test. |

### Decide (0)

See Decisions needed.

| Feature | Size | Into / owner | Note |
|---|---|---|---|

## Doing it

- Keepers keep their existing id, so Target and verification-view links to them still resolve; only the ids of merged and dropped Features must be removed from `method/targets/`, `method/targets/verification/`, `features/index.md` and `targets/catalogue.json`.
- Merge by moving each absorbed Feature's distinctive checks into the keeper, not by concatenating files.
- Re-run the catalog validation from [feature-cleanup-validation.md](feature-cleanup-validation.md) afterwards.
