---
type: target
id: integration
title: Integration
---

# Integration

What a good integration with an external system looks like, and how to check it. Integrations are explicit application boundaries: the application owns its domain model, and an adapter translates between that model and the external system's contract. Their shape is defined by the [Integration](../../metamodel/design/integration.md) concept.

## Applies when

- the work connects the application to an external system, or changes an existing connection;
- the work converts an existing or external dataset into the application.

## Governs

[Integration](../../metamodel/design/integration.md) specifications, their adapters and tests, and data conversion jobs.

## Outputs

| Output | Where | When |
|---|---|---|
| Integration specification | `specs/design/integrations/<system>.md` | per in-scope external system |
| Adapter | the integrating capability's slice | per external system |
| Contract and failure-path tests | the test suite | per external system |

## Features

Compiled from the Features that impact this Target (`impacts: [integration]`). Apply each one's *Impact on integration* section and its Checks to the outputs in scope.

- [Adapter isolation](../../features/integration/adapter-isolation.md): Capability code depends on an application-owned interface; a dedicated adapter owns the vendor contract — so vendor types never leak into domain code.
- [Compatibility and versioning](../../features/integration/compatibility-versioning.md): Contract versioning and compatibility behavior are defined — so an external contract change doesn't silently break the integration.
- [Contract and failure-path tests](../../features/integration/contract-and-failure-tests.md): Contract and applicable failure-path tests exist and run, with evidence accurately labeled — a mock-only test proves local behavior, not live compatibility.
- [Governed data conversion](../../features/integration/data-conversion.md): Move bounded existing/external datasets into an application's governed production model without confusing conversion with schema migration, seed data, interactive import, or continuous ETL.
- [Idempotency and retries](../../features/integration/idempotency-and-retries.md): Retries and replays are safe — through idempotency or explicit duplicate detection — and timeout/consistency/recovery behavior is defined.
- [Integration specification](../../features/integration/integration-spec.md): Every in-scope external system has a non-placeholder contract+adapter design recording how the app integrates with it.
- [Ownership and mapping](../../features/integration/ownership-and-mapping.md): For every exchanged entity/field, who owns the data and the decision is explicit, and the mapping between external and internal shapes is defined.
- [Reconciliation path](../../features/integration/reconciliation-path.md): Asynchronous or synchronized data has an operational reconciliation path — a way to detect and correct drift between systems.
- [Secrets and timeouts](../../features/integration/secrets-and-timeouts.md): External calls never block forever and never commit secrets — timeouts are explicit and secrets are externalized.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
