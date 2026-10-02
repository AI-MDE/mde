---
type: target
id: api
title: API
---

# API

What a good API looks like, and how to check it. The API is the integration boundary of each capability; it is built from the [API design](../design/api-design.md) (operations and access on entities) and the chosen [architecture](../../architecture/api.md).

## Applies when

- the work creates or changes endpoints or route handlers;
- a capability declares or changes its API boundary.

## Governs

The application's endpoints, their request and response contracts, and the generated `openapi.yaml`.

## Outputs

| Output | Where | When |
|---|---|---|
| Routes, services, types per capability | the capability's slice, as the stack lays it out | per implemented capability |
| Rule enforcement | the service of the operation the rule governs | per business rule |
| Authentication endpoints | the shared auth module | when authentication is in scope |
| `openapi.yaml` | generated from the routes | always |

## Features

Compiled from the Features that impact this Target (`impacts: [api]`). Apply each one's *Impact on api* section and its Checks to the outputs in scope.

- [Application configuration contract](../../features/server/env-contract.md): Make application configuration explicit, discoverable and appropriate to the selected runtime.
- [Application start and health contract](../../features/server/app-start-contract.md): Start the required application components predictably and identify the result without disturbing unrelated processes.
- [Authentication](../../features/architecture/authentication.md): Establish and maintain the identity of the acting user when authentication is required.
- [Base-path routing — one model for dev and Apache deploy](../../features/web-ui/base-path-routing.md): Every web + API surface must run under a **configurable base-path folder** (e.g. `/<app>/`, `/<app>/api/`), not assume it owns the server root.
- [Boundary validation](../../features/server/boundary-validation.md): Validation happens where inputs cross into the system — API/UI boundaries and important business-rule boundaries — not scattered or skipped.
- [Business-rule responses](../../features/api/business-rule-responses.md): Business-rule failures return useful, intentional responses — not generic errors.
- [Capability API boundary](../../features/api/capability-api-boundary.md): Each capability exposes its own API boundary when implemented; endpoints map to capability use cases, not random database operations.
- [Consistent access enforcement](../../features/architecture/shared-access-enforcer.md): Enforce declared permissions consistently across application entry points.
- [Endpoint contracts](../../features/api/endpoint-contracts.md): Request and response contracts are explicit and testable — not implicit shapes.
- [OpenAPI contract](../../features/api/openapi-contract.md): The API's request/response contracts (`endpoint-contracts`) exist as real code and route markers, but nothing machine-readable describes them app-wide.
- [Optimistic locking](../../features/persistence/optimistic-locking.md): Concurrent updates to the same record must not silently overwrite each other.
- [Related-entity display (Display Label)](../../features/web-ui/reference-display.md): When a page shows **or captures** a **related entity** — the employee on an assignment, the customer on an order, the reviewer on a performance review — it uses that entity's **Display Label**, the human-readable label, not the raw technical `id` and not (by default) the Business Key.
- [Request/response validation](../../features/api/request-response-validation.md): Validation failures are deterministic and testable — the same input always fails the same way.
- [Status code discipline](../../features/api/status-code-discipline.md): Status codes are intentional and consistent — happy path, validation failure, business-rule failure, and not-found/conflict each return the right code.
- [Test request correlation](../../features/testing/test-correlation-id.md): Connect test activity to the application interactions it actually exercised when cross-boundary evidence is needed.
- [Thin routes, fat services](../../features/server/thin-routes-fat-services.md): Keep business behavior in services/use-cases and data access in repositories — routes and UI handlers stay thin.
- [User identity context](../../features/architecture/user-identity.md): The acting user's identity — id, roles, and tenant — is a **single context object** built once at the request boundary and **passed down through the layers**, so every layer reads the same principal rather than re-deriving it or pulling it from globals.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
