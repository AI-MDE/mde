---
type: target
id: testing
title: Testing
---

# Testing

What good tests look like, and how to check them: tests prove behavior, not just that files exist or the application builds. Their results are evidence, governed by the [evidence](evidence.md) Target.

## Applies when

- the work implements or changes behavior: a use case, business rule, entity operation, page, or integration;
- the work writes or changes tests or the test harness.

## Governs

The test suites, their scenarios and adapters, and their captured output.

## Outputs

| Output | Where | When |
|---|---|---|
| Behavioral scenarios (use cases, business rules, acceptance) | `tests/` (for example `tests/use-cases/`, `tests/business-rules/`), with their step adapters | per use case and business rule |
| API tests | `tests/api/` | per capability with an API |
| UI tests | `tests/ui/` | per capability with a user interface |
| Unit tests | the unit runner's location | for isolated internal behavior |
| Test reports, logs, screenshots | `evidence/tests/` | per run |
| Coverage | `evidence/coverage/` | when coverage is measured |

## Features

Compiled from the Features that impact this Target (`impacts: [testing]`). Apply each one's *Impact on testing* section and its Checks to the outputs in scope.

- [Annotations (reviewer feedback on live pages)](../../features/prototyping/annotations.md): Reviewer feedback attached to live page elements, persisted and re-displayed on reload, so a reviewer (or an AI) can leave contextual notes on the running prototype.
- [Authentication](../../features/architecture/authentication.md): Establish and maintain the identity of the acting user when authentication is required.
- [Behavior scenario traceability](../../features/testing/gherkin-traceability.md): Express required behavioral verification as readable scenarios with a trace to the obligation being proven.
- [Behavior test adapters](../../features/testing/use-case-step-adapter.md): Make selected behavioral scenarios executable through the relevant application interfaces.
- [Business event recording](../../features/architecture/business-event-recording.md): One **canonical recorder** writes every accepted business event to one append-only **journal**, so a declared fact is recorded the same way wherever it is produced — and so there is one place evidence, audit, and the viewer can read it from.
- [Captured command output](../../features/testing/captured-command-output.md): Executable checks leave captured output as evidence artifacts — a prose "passed" line is not sufficient.
- [Contract and failure-path tests](../../features/integration/contract-and-failure-tests.md): Contract and applicable failure-path tests exist and run, with evidence accurately labeled — a mock-only test proves local behavior, not live compatibility.
- [Dependency resolution (static)](../../features/testing/dependency-resolution.md): Every `import`/`require` in generated source resolves to a **declared** dependency — using a package not in the scoped output/evidence inventory is a failure, even if the file `--check`s clean.
- [Governed data conversion](../../features/integration/data-conversion.md): Move bounded existing/external datasets into an application's governed production model without confusing conversion with schema migration, seed data, interactive import, or continuous ETL.
- [Measured code coverage](../../features/testing/coverage-threshold.md): Measure source execution coverage against an explicitly adopted threshold without confusing it with behavioral completeness.
- [Persistence integration test (real schema, no mocked DB)](../../features/persistence/persistence-integration-test.md): Persistence is proven against a **real** schema, not a mocked/fake pool.
- [Production runtime baseline](../../features/deployment/production-runtime.md): Define the operational qualities every selected deployment mechanism must realize: one verified artifact, external configuration/secrets, least privilege, persistence, health, observability, safe database lifecycle, backup/restore, upgrade, rollback, and repeatable evidence.
- [Required-operation UI coverage (§7)](../../features/testing/required-operation-ui-coverage.md): Design coverage proves a required operation is **rendered**; this proves it **works** — every role-permitted operation a page part renders has a UI/E2E scenario that performs it.
- [Stable selectors](../../features/web-ui/stable-selectors.md): Important elements carry stable selectors or accessible labels — enabling both E2E test targeting and annotation targeting.
- [Test request correlation](../../features/testing/test-correlation-id.md): Connect test activity to the application interactions it actually exercised when cross-boundary evidence is needed.
- [Test scenarios](../../features/testing/test-scenarios.md): Provide concrete, repeatable proofs for scoped required behavior and failure cases.
- [Test style by layer](../../features/testing/test-style-by-layer.md): Use suitable test techniques for each obligation while keeping behavioral scenarios understandable.
- [UI execution screenshots](../../features/testing/ui-screenshots.md): Provide visual evidence of required UI scenario outcomes and failures.
- [UI operation coverage](../../features/ui-shared/operation-coverage.md): Show whether required user interactions are represented and work through the designed UI.
- [Use-case execution evidence and report](../../features/testing/use-case-execution-report.md): Present expected and observed behavior with traceable execution evidence for review.
- [Verification check classification](../../features/testing/static-vs-executable-classification.md): Distinguish artifact inspection, executable checks, environment dependencies and semantic review without hiding missing evidence.
- [Versioned migrations](../../features/persistence/versioned-migrations.md): Evolve persisted structure repeatably while protecting existing data and adopted contracts.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
