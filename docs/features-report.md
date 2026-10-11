# MDE Method — Features

Method 0.3.98: **143 build Features**, by primary Target (the first Target each impacts), with a one-line abstract, the other Targets it impacts, and its number of script Checks (*Verify*); then the **37 optional Features**.

| Primary Target | Build Features |
|---|---|
| business-requirements | 15 |
| architecture | 4 |
| application-design | 8 |
| api-design | 1 |
| ui-design | 8 |
| persistence-design | 5 |
| prototype | 1 |
| dev-setup | 3 |
| run-app | 5 |
| server | 7 |
| api | 7 |
| persistence | 6 |
| integration | 10 |
| web-ui | 20 |
| testing | 14 |
| evidence | 4 |
| documentation | 4 |
| deployment | 5 |
| method-change | 6 |
| None (never compiled into a Target) | 10 |

## business-requirements (15)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [business-requirements-abe](mde/method/features/business-requirements/abe.md) | Model the entities in ABEs: cohesive groups around one primary business concept, each under the capability that is its home. | prototype | 1 |
| [business-requirements-aspects](mde/method/features/business-requirements/aspects.md) | The rules of the business-requirements Target for applying optional Features: choosing, from the business need, which ones each concept needs. | — | — |
| [business-requirements-business-event](mde/method/features/business-requirements/business-event.md) | A state change may produce a business event; it is not an event by itself. | — | — |
| [business-requirements-business-rule](mde/method/features/business-requirements/business-rule.md) | Define business meaning precisely enough to implement and test, without prescribing an algorithm; enforcement mechanisms belong in Design. | — | 1 |
| [business-requirements-capability](mde/method/features/business-requirements/capability.md) | It states its purpose, primary actors, business outcomes, its primary entity when that helps define the boundary, and links to its workflows, its conceptual data model, the ABEs it uses (its own first, each by its… | — | 1 |
| [business-requirements-diagrams](mde/method/features/business-requirements/diagrams.md) | Diagrams are views; they never hold meaning the concepts lack. | — | — |
| [business-requirements-domain](mde/method/features/business-requirements/domain.md) | The Domain overview identifies the business problem or opportunity, the business goals, what is in and out of scope, assumptions, constraints, and stakeholders. | — | 2 |
| [business-requirements-entity](mde/method/features/business-requirements/entity.md) | Preserve meaningful relationship labels, roles, cardinalities, temporal meaning, and ownership: each relationship is a row of the Relationships table with its Role, Cardinality, Kind, and Cascade (Entity), never a… | — | 2 |
| [business-requirements-glossary](mde/method/features/business-requirements/glossary.md) | Cover domain nouns, roles, statuses, and key processes; leave out generic English and technical jargon. | — | — |
| [business-requirements-role](mde/method/features/business-requirements/role.md) | Each role states its business responsibility, the goals and outcomes it owns, the capabilities and use cases it uses, the decisions, approvals, confirmations, or information it supplies, and its business-level… | — | 1 |
| [business-requirements-use-case](mde/method/features/business-requirements/use-case.md) | Steps express business interactions and system responsibilities, not only pages or internal function calls: who acts, what is requested, the relevant context, the operation actually invoked, and its outcome. | — | 1 |
| [business-requirements-workflow](mde/method/features/business-requirements/workflow.md) | Create a workflow only when a meaningful process spans several use cases, actors, or states over time. | — | — |
| [business-transaction-analysis](mde/method/features/business-requirements/business-transaction-analysis.md) | Confirm that a use case expresses a real business objective and a coherent business interaction rather than a generic record operation. | — | — |
| [industry-patterns](mde/method/features/business-requirements/industry-patterns.md) | Elicit requirements from what is already known about the business's industry. | prototype | — |
| [role-success-factors](mde/method/features/business-requirements/role-success-factors.md) | A role exists to achieve something. Its Critical Success Factors (CSFs) say what: the few things the role must get right for the business to succeed (a dispatcher: every urgent request assigned within the hour; a… | ui-design | — |

## architecture (4)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [architecture-conformance](mde/method/features/architecture/conformance.md) | The code follows the resolved architecture: its layers, dependency direction, boundaries, and cross-cutting mechanisms. | — | — |
| [architecture-content](mde/method/features/architecture/content.md) | The overview records layers, boundaries, request flow, and integration points, references the selected stack, and keeps UI, API, service or domain, persistence, and integration concerns separate. | — | 1 |
| [architecture-diagrams](mde/method/features/architecture/diagrams.md) | Create the architecture diagram with the first specification that introduces a component or layer, and the interaction diagram with it: how the layers communicate on the main request path, and in each key scenario… | ui-design | 1 |
| [architecture-resolve-selections-into-specs](mde/method/features/architecture/resolve-selections-into-specs.md) | A preset name records a selection, not a complete architecture. | — | 1 |

## application-design (8)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [application-design-aspect-realization](mde/method/features/application-design/aspect-realization.md) | The rules of the application-design Target for realizing optional Features: those the requirements apply, and those the design chooses itself. | — | — |
| [application-design-capability-design-index](mde/method/features/application-design/capability-design-index.md) | It records the capability's primary entity, its module boundary (what it owns and what it consumes from other capabilities), and references to its entities, use cases, and pages. | — | — |
| [application-design-policy-stays-in-requirements](mde/method/features/application-design/policy-stays-in-requirements.md) | Business policy is requirements: the allocation limit and the meaning of overlapping dates are requirements; the calculation algorithm, the atomic validate-and-write mechanism, and how a conflict is presented are design. | — | — |
| [application-design-use-case-realization](mde/method/features/application-design/use-case-realization.md) | Capture how a use case is realized in its own design semantics or in the Pages, API Contracts, Data Model, and Integrations it references. | — | — |
| [application-design-verifying-requirements-and-design](mde/method/features/application-design/verifying-requirements-and-design.md) | Verification checks that requirements and design are complete, consistent, and executable enough to realize the business behavior. | — | — |
| [application-design-what-design-does](mde/method/features/application-design/what-design-does.md) | Determine how the requested requirements are realized within the selected architecture and stack: reason about alternatives, choose a realization, and check that it preserves business meaning. | — | — |
| [design-in-catalog-terms](mde/method/features/application-design/design-in-catalog-terms.md) | Design is technical, brief, and stated once: the reusable Features an entity or operation applies, recorded in the application's Design Catalog with the realization chosen and applied by id in each Capability Design;… | persistence-design | 1 |
| [traceability-to-business-specs](mde/method/features/application-design/traceability-to-business-specs.md) | Every design artifact must trace back to business specs (capability, entity, use case, or rule) — design is the bridge, not a new source of truth. | — | — |

## api-design (1)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [api-design-rules](mde/method/features/api-design/api-design-rules.md) | There is no design-time endpoint table. | — | — |

## ui-design (8)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [page-defaulting](mde/method/features/ui-design/page-defaulting.md) | Generate the page set from the requirements by the UI conventions, not page by page. | — | — |
| [ui-design-actions-and-their-target](mde/method/features/ui-design/actions-and-their-target.md) | Every modifying action belongs to one panel, resolves to a declared operation, and has exactly one target, derived from its panel context: | — | — |
| [ui-design-maintenance](mde/method/features/ui-design/maintenance.md) | Every entity in scope has at least one Maintenance panel: the canonical place it is maintained. | — | — |
| [ui-design-operation-coverage](mde/method/features/ui-design/operation-coverage.md) | Derive the required UI operations from the users, use cases, and declared entity operations that need a UI, not from the pages that happen to exist. | — | 1 |
| [ui-design-the-built-page](mde/method/features/ui-design/the-built-page.md) | A built page realizes its use cases and entities with real behavior: usable labels, validation, and the loading, empty, error, success, and access-denied states that apply. | — | — |
| [ui-design-the-page-set](mde/method/features/ui-design/the-page-set.md) | Understand the purpose, actors, inputs, actions, and navigation before choosing pages. | — | — |
| [ui-patterns](mde/method/features/ui-design/ui-patterns.md) | Give the AI a small, preferred pattern sandbox before it invents a custom page. | — | — |
| [use-case-wizards](mde/method/features/ui-design/use-case-wizards.md) | A user should be able to start from what they want to do, not from where the data lives. | web-ui, prototype | — |

## persistence-design (5)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [audit-history](mde/method/features/persistence/audit-history.md) | When the business needs to know who changed what, when (and optionally the before/after), the entity carries audit fields and/or a history trail — deliberately, per the design, not as an accidental side effect. | persistence | — |
| [optimistic-locking](mde/method/features/persistence/optimistic-locking.md) | Concurrent updates to the same record must not silently overwrite each other. | persistence | — |
| [persistence-design-rules](mde/method/features/persistence/persistence-design-rules.md) | Entities stay shared concepts: do not make an entity owned by one capability just because one capability writes it first, unless the requirements scope it that way. | — | 1 |
| [schema-from-entities](mde/method/features/persistence/schema-from-entities.md) | Persistence reflects the entity model without making entities artificially owned by one capability — schema follows the confirmed entities, not the other way around. | — | 1 |
| [storage-view-model](mde/method/features/persistence/storage-view-model.md) | Record how logical entities, relationships and object-specific concerns map to the selected persistence technology. | — | — |

## prototype (1)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [prototype](mde/method/features/prototype/prototype.md) | Let the user see, and correct, the application before any of it is built: its use cases and data model, its data, its navigation, and finally its pages, all on the MDE runtime against JSON data, with no backend code… | — | 1 |

## dev-setup (3)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [dev-setup-readiness-logs](mde/method/features/server/readiness-logs.md) | Each step writes the real captured output of what it ran, timestamped, while it runs; never a summary typed afterwards. | — | 2 |
| [env-contract](mde/method/features/server/env-contract.md) | Make application configuration explicit, discoverable and appropriate to the selected runtime. | — | 2 |
| [install-dev](mde/method/features/server/install-dev.md) | A generated app can bring its development environment up from nothing by a single documented script — so a new machine (or a verification run) goes from clone to a working, testable app without undocumented manual steps. | — | 1 |

## run-app (5)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [app-runtime-scripts](mde/method/features/server/app-runtime-scripts.md) | Provide automation adapters compatible with the application tooling and selected MDE/Workbench integration. | — | 1 |
| [app-start-contract](mde/method/features/server/app-start-contract.md) | Start the required application components predictably and identify the result without disturbing unrelated processes. | — | 2 |
| [base-path-routing](mde/method/features/web-ui/base-path-routing.md) | Every web + API surface must run under a configurable base-path folder (e.g. | — | 1 |
| [build-and-regression](mde/method/features/run-app/build-and-regression.md) | When a work generates runnable code, the app must actually build and its full test suite must still pass — proving the change compiles and did not break the rest of the app. | — | 2 |
| [standard-root-operations](mde/method/features/server/standard-root-operations.md) | Let users and automation invoke relevant build, execution and verification functions through a documented operations map. | — | — |

## server (7)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [boundary-validation](mde/method/features/server/boundary-validation.md) | Validation happens where inputs cross into the system — API/UI boundaries and important business-rule boundaries — not scattered or skipped. | — | — |
| [capability-vertical-slices](mde/method/features/server/capability-vertical-slices.md) | When the app is capability-based, source is organized by capability/vertical slice — matching the architecture's slices. | — | 2 |
| [engineering-for-reuse](mde/method/features/server/engineering-for-reuse.md) | The application's code grows with what is specific to the business, not with the number of entities. | persistence, application-design | 2 |
| [logging](mde/method/features/server/logging.md) | Logging is an explicit, consistent cross-cutting concern — a single structured mechanism used the same way everywhere — not `console.log` scattered ad hoc or invented per module. | — | 1 |
| [source-trace-header](mde/method/features/server/source-trace-header.md) | Connect implementation artifacts and important enforcement points to the knowledge they realize. | — | 1 |
| [stack-conformant-source](mde/method/features/server/stack-conformant-source.md) | Generated source follows the declared stack and project conventions, with consistent error and logging patterns — not ad hoc per file. | — | 2 |
| [thin-routes-fat-services](mde/method/features/server/thin-routes-fat-services.md) | Keep business behavior in services/use-cases and data access in repositories — routes and UI handlers stay thin. | — | — |

## api (7)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [api-checks](mde/method/features/api/api-checks.md) | Checks of the API Target that span several of its Features, so they belong to none of them alone. | — | 1 |
| [business-rule-responses](mde/method/features/api/business-rule-responses.md) | Business-rule failures return useful, intentional responses — not generic errors. | — | 1 |
| [capability-api-boundary](mde/method/features/api/capability-api-boundary.md) | Each capability exposes its own API boundary when implemented; endpoints map to capability use cases, not random database operations. | — | 1 |
| [endpoint-contracts](mde/method/features/api/endpoint-contracts.md) | Request and response contracts are explicit and testable — not implicit shapes. | — | — |
| [openapi-contract](mde/method/features/api/openapi-contract.md) | The API's request/response contracts (`endpoint-contracts`) exist as real code and route markers, but nothing machine-readable describes them app-wide. | — | 1 |
| [request-response-validation](mde/method/features/api/request-response-validation.md) | Validation failures are deterministic and testable — the same input always fails the same way. | — | — |
| [status-code-discipline](mde/method/features/api/status-code-discipline.md) | Status codes are intentional and consistent — happy path, validation failure, business-rule failure, and not-found/conflict each return the right code. | — | — |

## persistence (6)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [constraints-and-keys](mde/method/features/persistence/constraints-and-keys.md) | Foreign keys, constraints, and audit/history fields are deliberate and aligned with design — not accidental. | — | — |
| [meaningful-seed-data](mde/method/features/persistence/meaningful-seed-data.md) | Provide coherent fictional records that make design, prototyping and verification useful. | application-design | — |
| [persistence-checks](mde/method/features/persistence/persistence-checks.md) | Checks of the Persistence Target that span several of its Features, so they belong to none of them alone. | — | 1 |
| [persistence-integration-test](mde/method/features/persistence/persistence-integration-test.md) | Persistence is proven against a real schema, not a mocked/fake pool. | — | 1 |
| [runnable-migrate-seed](mde/method/features/persistence/runnable-migrate-seed.md) | Migrations and seeds must be runnable through the project, not just present as files — a fresh clone can apply them with the project's own tooling. | — | 3 |
| [versioned-migrations](mde/method/features/persistence/versioned-migrations.md) | Evolve persisted structure repeatably while protecting existing data and adopted contracts. | — | — |

## integration (10)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [adapter-isolation](mde/method/features/integration/adapter-isolation.md) | Capability code depends on an application-owned interface; a dedicated adapter owns the vendor contract — so vendor types never leak into domain code. | — | — |
| [compatibility-versioning](mde/method/features/integration/compatibility-versioning.md) | Contract versioning and compatibility behavior are defined — so an external contract change doesn't silently break the integration. | — | — |
| [contract-and-failure-tests](mde/method/features/integration/contract-and-failure-tests.md) | Contract and applicable failure-path tests exist and run, with evidence accurately labeled — a mock-only test proves local behavior, not live compatibility. | — | 1 |
| [data-conversion](mde/method/features/integration/data-conversion.md) | Move bounded existing/external datasets into an application's governed production model without confusing conversion with schema migration, seed data, interactive import, or continuous ETL. | — | — |
| [idempotency-and-retries](mde/method/features/integration/idempotency-and-retries.md) | Retries and replays are safe — through idempotency or explicit duplicate detection — and timeout/consistency/recovery behavior is defined. | — | — |
| [integration-checks](mde/method/features/integration/integration-checks.md) | Checks of the Integration Target that span several of its Features, so they belong to none of them alone. | — | — |
| [integration-spec](mde/method/features/integration/integration-spec.md) | Every in-scope external system has a non-placeholder contract+adapter design recording how the app integrates with it. | — | — |
| [ownership-and-mapping](mde/method/features/integration/ownership-and-mapping.md) | For every exchanged entity/field, who owns the data and the decision is explicit, and the mapping between external and internal shapes is defined. | — | — |
| [reconciliation-path](mde/method/features/integration/reconciliation-path.md) | Asynchronous or synchronized data has an operational reconciliation path — a way to detect and correct drift between systems. | — | — |
| [secrets-and-timeouts](mde/method/features/integration/secrets-and-timeouts.md) | External calls never block forever and never commit secrets — timeouts are explicit and secrets are externalized. | — | — |

## web-ui (20)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [actionable-controls](mde/method/features/web-ui/actionable-controls.md) | Every visible control does something — a button wired to nothing is a defect. | — | — |
| [data-source-switch](mde/method/features/prototyping/data-source-switch.md) | Allow an explicitly selected environment or data source to be changed without rewriting page behavior. | — | — |
| [date-display-format](mde/method/features/web-ui/date-display-format.md) | When a page shows a business date — a calendar day the user cares about, such as a hire date, due date, start/end date, or review date — it presents it in a human-readable form, e.g. | — | — |
| [design-system-styling](mde/method/features/web-ui/design-system-styling.md) | Pages compose the project's shared design-system tokens/components rather than re-declaring shell/button/badge/table styling inline — so pages are visually consistent by construction. | — | — |
| [dev-login-page](mde/method/features/web-ui/dev-login-page.md) | A Login page is the app's front door — the `/login` entry point and the route guard that sends un-logged-in traffic there. | — | — |
| [governed-values-from-specs](mde/method/features/web-ui/governed-values-from-specs.md) | Any categorical/governed value a page shows or seeds — roles, statuses, enums, departments — uses the vocabularies defined in business specs, not invented alternatives. | business-requirements | — |
| [guided-workflows](mde/method/features/prototyping/guided-workflows.md) | End-user task flows that step a user through the existing live pages in a defined order, with instructions and progress — they do not duplicate the app's screens. | — | — |
| [lifecycle-transition-control](mde/method/features/web-ui/lifecycle-transition-control.md) | Present lifecycle decisions deliberately and safely without prescribing one universal control shape. | — | — |
| [live-page-navigation](mde/method/features/web-ui/live-page-navigation.md) | A built page demonstrates the workflow, not a static screen — real client-routing links between the app's pages, current page active. | — | — |
| [object-info-metadata](mde/method/features/web-ui/object-info-metadata.md) | Expose useful identity, audit or provenance context when the user needs it. | — | — |
| [operations-against-data](mde/method/features/web-ui/operations-against-data.md) | A filter/sort/page operation performs over the actual result set and re-renders — replacing the table with a hardcoded row, or describing what *would* happen, is a fake. | — | — |
| [real-dataset](mde/method/features/web-ui/real-dataset.md) | Render the scoped actual dataset and operation results rather than decorative placeholders. | — | — |
| [reference-display](mde/method/features/web-ui/reference-display.md) | When a page shows or captures a related entity — the employee on an assignment, the customer on an order, the reviewer on a performance review — it uses that entity's Display Label, the human-readable label, not the… | — | — |
| [role-switcher](mde/method/features/prototyping/role-switcher.md) | A header control to act as a role, and for person-scoped roles (those that view their own/their team's data) as a specific seeded person. | — | — |
| [row-selection-affordance](mde/method/features/web-ui/row-selection-affordance.md) | Soft guidance on how a list row is selected. This is advice, not a rule — its review questions are advisory, and do not independently block acceptance. | — | — |
| [single-tier-live-page](mde/method/features/web-ui/single-tier-live-page.md) | Use the same working page implementation for prototyping and the application where appropriate. | — | — |
| [stable-selectors](mde/method/features/web-ui/stable-selectors.md) | Important elements carry stable selectors or accessible labels — enabling both E2E test targeting and annotation targeting. | — | — |
| [ui-states](mde/method/features/web-ui/ui-states.md) | Pages represent the states a real user hits — not just the happy populated view. | — | — |
| [user-profile-header](mde/method/features/web-ui/user-profile-header.md) | Every page shows who is acting — a user-profile control at the top-right of the header, with an avatar and the user's display-label (name). | — | — |
| [web-ui-checks](mde/method/features/web-ui/web-ui-checks.md) | Checks of the Web UI Target that span several of its Features, so they belong to none of them alone. | — | — |

## testing (14)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [captured-command-output](mde/method/features/testing/captured-command-output.md) | Executable checks leave captured output as evidence artifacts — a prose "passed" line is not sufficient. | — | 1 |
| [coverage-threshold](mde/method/features/testing/coverage-threshold.md) | Measure source execution coverage against an explicitly adopted threshold without confusing it with behavioral completeness. | — | 1 |
| [end-to-end-tests](mde/method/features/testing/end-to-end-tests.md) | Prove that people can do their work through the application itself, in a browser, against its real backend and database, and show it: every end-to-end scenario leaves screenshots of what the user saw, so a reviewer… | evidence, web-ui | 4 |
| [gherkin-traceability](mde/method/features/testing/gherkin-traceability.md) | Express required behavioral verification as readable scenarios with a trace to the obligation being proven. | — | 1 |
| [readable-test-data](mde/method/features/testing/readable-test-data.md) | Tests are the part users and developers read, so they are data in business language: Gherkin scenarios with tables, written in common phrases, each implemented once for every entity, never step code repeated per entity. | — | 3 |
| [required-operation-ui-coverage](mde/method/features/testing/required-operation-ui-coverage.md) | Design coverage proves a required operation is rendered; this proves it works — every role-permitted operation a page part renders has a UI/E2E scenario that performs it. | — | 1 |
| [static-vs-executable-classification](mde/method/features/testing/static-vs-executable-classification.md) | Distinguish artifact inspection, executable checks, environment dependencies and judgment by a second agent (audit) without hiding missing evidence. | — | 1 |
| [test-correlation-id](mde/method/features/testing/test-correlation-id.md) | Connect test activity to the application interactions it actually exercised when cross-boundary evidence is needed. | — | — |
| [test-scenarios](mde/method/features/testing/test-scenarios.md) | Provide concrete, repeatable proofs for scoped required behavior and failure cases. | — | — |
| [test-style-by-layer](mde/method/features/testing/test-style-by-layer.md) | Use suitable test techniques for each obligation while keeping behavioral scenarios understandable. | — | — |
| [testing-running-the-tests](mde/method/features/testing/running-the-tests.md) | Record the command for each test category and for the complete suite, with any setup such as a database, in the technology Specs, so a person or an AI can run them without asking. | — | 1 |
| [ui-screenshots](mde/method/features/testing/ui-screenshots.md) | Provide visual evidence of required UI scenario outcomes and failures. | — | 1 |
| [use-case-execution-report](mde/method/features/testing/use-case-execution-report.md) | Present expected and observed behavior with traceable execution evidence for review. | evidence | 2 |
| [use-case-step-adapter](mde/method/features/testing/use-case-step-adapter.md) | Make selected behavioral scenarios executable through the relevant application interfaces. | — | — |

## evidence (4)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [code-coverage-matrix](mde/method/features/documentation/code-coverage-matrix.md) | Show which required operations are realized at applicable application surfaces, separately from execution/test coverage. | — | 1 |
| [evidence-architecture-audit](mde/method/features/evidence/architecture-audit.md) | The rules of the evidence Target for the Architecture Audit and the other Audit Reports that no other Feature supplies. | — | 1 |
| [evidence-attachment](mde/method/features/documentation/evidence-attachment.md) | Verification evidence is attached to the relevant work, with the kinds of evidence distinguished — so a reviewer can find proof, not just claims. | — | 2 |
| [evidence-test-coverage](mde/method/features/evidence/test-coverage.md) | Rows come from the Specs, not from the tests that happen to exist: each use case and its significant alternate paths, each business rule with its violating and boundary cases, each entity operation including… | — | 1 |

## documentation (4)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [operator-guide](mde/method/features/documentation/operator-guide.md) | A deployable app ships a runbook for whoever installs, deploys, and operates it — covering setup, deployment for the in-scope target, and troubleshooting of common operational issues. | — | — |
| [release-notes](mde/method/features/documentation/release-notes.md) | Explain user-visible changes, migration implications, and known limitations in a release. | — | — |
| [stale-doc-detection](mde/method/features/documentation/stale-doc-detection.md) | Stale screenshots/docs are flagged, not silently kept — outdated documentation is surfaced rather than left to mislead. | — | — |
| [user-guide](mde/method/features/documentation/user-guide.md) | A UI-bearing app ships one consolidated, whole-system manual an end user reads to operate the application — distinct from the per-use-case walkthroughs, which each trace a single actor path. | — | — |

## deployment (5)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [apache-folder-deploy](mde/method/features/deployment/apache-folder-deploy.md) | When `apache-folder` is explicitly selected, the app is served by Apache under URL folders (`https://host/<app>/`, `https://host/<app>/api/`, `https://host/workbench/`) via reverse proxy — not by exposing raw ports… | — | — |
| [cloud-deployment](mde/method/features/deployment/cloud-deployment.md) | When `cloud` is explicitly selected, getting the application into its cloud target is a documented, repeatable pipeline, not a sequence of console clicks — so a deploy is reproducible and a rollback is possible. | — | — |
| [containerization](mde/method/features/deployment/containerization.md) | When `container` is explicitly selected, the application builds into a container image by a committed, reproducible recipe — so it runs the same way on any host, with no "works on my machine" drift. | — | — |
| [orchestration](mde/method/features/deployment/orchestration.md) | When `orchestration` is explicitly selected and the application is deployed to an orchestrator, its runtime shape — replicas, config, secrets, health, resources — is declared as committed manifests, not configured by… | — | — |
| [production-runtime](mde/method/features/deployment/production-runtime.md) | Define the operational qualities every selected deployment mechanism must realize: one verified artifact, external configuration/secrets, least privilege, persistence, health, observability, safe database lifecycle,… | — | 1 |

## method-change (6)

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [commands-stay-target-agnostic](mde/method/features/method/commands-stay-target-agnostic.md) | Enforce the applicable owning contract "Commands are target-agnostic" with an actual check, not just prose. | — | — |
| [incoming-file-pipeline](mde/method/features/method/incoming-file-pipeline.md) | Handle imported files, existing modifications, and session edits through one identify, analyze, and disposition process. | — | — |
| [method-change-checks](mde/method/features/method/method-change-checks.md) | Checks of the Method change Target that span several of its Features, so they belong to none of them alone. | — | 1 |
| [method-internal-consistency](mde/method/features/method/method-internal-consistency.md) | Keep Method concepts, Strategies, Features, Targets, and references consistent after changes. | — | 2 |
| [reference-doc-reconciliation](mde/method/features/method/reference-doc-reconciliation.md) | Keep Method definitions and explanatory documentation consistent without introducing a second behavioral authority. | — | — |
| [semantic-references](mde/method/features/method/semantic-references.md) | Connect knowledge and realization through resolvable references to actual owning concepts. | — | 1 |

## None (never compiled into a Target) (10)

These Features have an empty `impacts:` list: no Target compiles them, so no agent reads them.

| Feature | Abstract | Also impacts | Checks |
|---|---|---|---|
| [capability-docs](mde/method/features/documentation/capability-docs.md) | Work that implements or changes a capability also produces its docs — scoped to what it built, not the whole application. | — | — |
| [change-rationale](mde/method/features/documentation/change-rationale.md) | A reviewer can understand what changed and why — the documentation explains the change, not just the end state. | — | — |
| [changelog](mde/method/features/documentation/changelog.md) | Provide a human-readable account of meaningful application changes when requested by the project, so a reviewer can understand what changed and why, not just the end state. | — | — |
| [context-propagation](mde/method/features/architecture/context-propagation.md) | A request carries a single request context — established once at the boundary and threaded down through service and repository layers — so every layer serving that request sees the same identity, correlation, and… | — | — |
| [cross-cutting-concerns](mde/method/features/architecture/cross-cutting-concerns.md) | Make validation, auth, logging, errors, and transactions explicit in the architecture rather than scattered ad hoc. | — | — |
| [dependency-resolution](mde/method/features/testing/dependency-resolution.md) | Every `import`/`require` in generated source resolves to a declared dependency — using a package not in the scoped output/evidence inventory is a failure, even if the file `--check`s clean. | — | 1 |
| [model-derived-data-pipeline](mde/method/features/prototyping/model-derived-data-pipeline.md) | Provide connected fictional records that explain the model and support usable previews and tests. | — | — |
| [operation-coverage](mde/method/features/ui-shared/operation-coverage.md) | Show whether required user interactions are represented and work through the designed UI. | — | — |
| [shared-access-enforcer](mde/method/features/architecture/shared-access-enforcer.md) | Enforce declared permissions consistently across application entry points. | — | — |
| [user-identity](mde/method/features/architecture/user-identity.md) | The acting user's identity — id, roles, and tenant — is a single context object built once at the request boundary and passed down through the layers, so every layer reads the same principal rather than re-deriving… | — | — |

## Optional Features (37)

Applied by choice to an object, in the requirements or the design; never compiled into a Target.

| Feature | Abstract | Scope | Applied in |
|---|---|---|---|
| aggregate-transaction | An operation happens completely or not at all: if any check fails, nothing is changed. | operation | design |
| annotations | People leave notes on the pages of the application, on a document or a page element. | application | requirements |
| assignment | A record is assigned to a person who is responsible for it. | entity, use-case | requirements |
| asynchronous-operation | A long operation is accepted at once and finishes in the background, and people can see how it went. | operation, use-case | requirements, design |
| attachments | Files are attached to a record and downloaded again. | attribute | requirements, design |
| audit-trail | Each record says when it was created and changed, and, as chosen, by whom, and keeps its history. | entity | requirements, design |
| bookmarks | People keep their own list of records to come back to. | entity | requirements |
| business-journal | Business events, such as a request submitted or a sale activated, are written to the business journal as they happen. | entity | requirements, design |
| comments | People discuss a record in comments kept with it. | entity | requirements |
| following | People follow a record to hear about its changes. | entity | requirements |
| foreign-key-indexes | Every link between records can be followed quickly: each foreign key has an index. | application | design |
| hierarchy | Records nest under a parent of the same kind, to any depth, always within the same parent record and never in a loop. | entity | requirements, design |
| immutable-record | Once written, these records are never changed or deleted. | entity | requirements, design |
| inbox | Each person has one place listing what needs their attention. | application | requirements |
| last-write-wins | For simple records, the latest saved edit wins; rules that span records are still protected by locking. | entity | design |
| mentions | Naming a person in a comment or message tells them. | entity | requirements |
| messaging | People send messages to each other, or about a record. | application, entity | requirements |
| notifications | People are told when something they care about happens. | entity, operation, use-case | requirements |
| optimistic-concurrency | Two people editing the same record cannot silently overwrite each other: the second save is refused and asked to refresh. | entity | requirements, design |
| ordering | Items keep a numbered order (1, 2, 3…): new ones go last, and people can rearrange the whole list at once. | entity, relation | requirements, design |
| outbox | What the application sends out is recorded with the change that caused it and delivered reliably, after that change is saved. | application | requirements, design |
| own-records-only | A person sees and works on only their own records, such as a technician's profile and the requests assigned to them. | entity | requirements, design |
| pagination | Lists come a page at a time, can be filtered and sorted, and always in the same order; people see, and count, only the records they are allowed to. | entity, relation | requirements, design |
| partial-update | A form changes only the fields people may edit: the system sets ids, statuses and timestamps itself, and a change leaves every other field as it was. | application | design |
| polymorphic-reference | One link that can point at different kinds of record, always at one that exists. | entity, relation | design |
| restricted-delete | A record that others still refer to cannot be deleted, and nothing is purged behind anyone's back. | entity | design |
| role-based-access | What someone may do follows from their role, as the use cases give it; every operation checks it. | entity, operation, use-case | requirements, design |
| save-for-later | People can stop part-way and come back to finish, without losing what they entered. | entity, use-case | requirements |
| search | People find records by typing what they remember of them. | entity | requirements, design |
| sharing | A person can share a record with others, who then see it. | entity | requirements |
| single-primary | Exactly one child is the primary one, such as a customer's main contact; naming a new one replaces the old. | entity, relation | requirements, design |
| soft-delete | Deleting keeps the record, marked with when it was deactivated: it leaves the lists, and its history and links stay readable. | entity | requirements, design |
| standard-errors | Every refusal says why with a fixed code (invalid input, not allowed, not found, changed by someone else, duplicate, or a business rule) and never shows internals. | application | design |
| state-machine | A record moves through named statuses by its operations; an action applies only from the right status, and doing it twice is refused. | entity, operation | requirements, design |
| status-history | Every status change is recorded (from what, to what, by whom, when and why), starting with the record's first status. | entity | requirements, design |
| storage-naming | Tables and columns are named from the model by one convention, so storage names are never written down twice. | application | design |
| tags | People label records freely to find them again. | entity | requirements |
