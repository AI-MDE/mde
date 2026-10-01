---
type: target
id: TARGET-TESTING
title: Testing and Coverage Target Profile
applies_when:
  - a work creates or modifies source code
  - a work changes business rules, APIs, page behavior, workflows, or persistence
---

# Testing and Coverage Target Profile

## Purpose

Testing must prove behavior, not just that files exist or the app builds.

## Outputs

The artifacts a work loading this target must produce. The verifier reads this
(authoritative) list and checks the work's manifest contains each. `when` gates
applicability to the work's scope.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| test-scenario | test-scenario-definition | tests/scenarios/{uc}/ | use-case | always |
| use-case-feature | use-case-execution-definition | tests/use-cases/ | use-case | always |
| use-case-step-adapter | use-case-execution-adapter | tests/use-cases/steps/ | — | always |
| use-case-run-evidence | test-execution-evidence | reports/evidence/tests-*/ | — | always |
| use-case-report | test-execution-report | reports/use-cases/{uc}.html | use-case | always |
| api-test | api-behaviour-proof | tests/api/{cap}.feature | business-capability | api |
| ui-test | ui-behaviour-proof | tests/ui/{cap}.feature | business-capability | web-ui |
| rule-test | rule-violation-proof | tests/business-rules/{rule}.feature | business-rule | always |
| rule-test-report | rule-execution-evidence | reports/evidence/tests-business-rules/ | — | always |
| coverage-report | coverage-evidence | reports/evidence/coverage/ | — | always |
| test-evidence | test-execution-evidence | work/current/verification/logs/ | — | always |
| migrate-log | migration-evidence | work/current/verification/logs/migrate.log | — | persistence |
| seed-log | seed-evidence | work/current/verification/logs/seed.log | — | persistence |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [annotations](../../features/prototyping/annotations.md)
- [authentication](../../features/architecture/authentication.md)
- [business-event-recording](../../features/architecture/business-event-recording.md)
- [captured-command-output](../../features/testing/captured-command-output.md)
- [contract-and-failure-tests](../../features/integration/contract-and-failure-tests.md)
- [coverage-threshold](../../features/testing/coverage-threshold.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [dependency-resolution](../../features/testing/dependency-resolution.md)
- [gherkin-traceability](../../features/testing/gherkin-traceability.md)
- [operation-coverage](../../features/ui-shared/operation-coverage.md)
- [persistence-integration-test](../../features/persistence/persistence-integration-test.md)
- [production-runtime](../../features/deployment/production-runtime.md)
- [required-operation-ui-coverage](../../features/testing/required-operation-ui-coverage.md)
- [stable-selectors](../../features/web-ui/stable-selectors.md)
- [static-vs-executable-classification](../../features/testing/static-vs-executable-classification.md)
- [test-correlation-id](../../features/testing/test-correlation-id.md)
- [test-scenarios](../../features/testing/test-scenarios.md)
- [test-style-by-layer](../../features/testing/test-style-by-layer.md)
- [ui-screenshots](../../features/testing/ui-screenshots.md)
- [use-case-execution-report](../../features/testing/use-case-execution-report.md)
- [use-case-step-adapter](../../features/testing/use-case-step-adapter.md)
- [versioned-migrations](../../features/persistence/versioned-migrations.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

