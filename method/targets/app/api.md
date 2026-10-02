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

## Rules

### Boundary and coverage

- Each implemented capability exposes its own API boundary; its endpoints map to its use cases and entity operations, not to arbitrary database operations. Cross-capability access goes through APIs or defined interfaces, never another capability's internals. APIs do not expose persistence details.
- **Every entity operation has an endpoint**: each operation a role may perform, create, read, update, delete and lifecycle (submit, approve, close, cancel), is implemented by a route handler that declares it with the inline marker `// MDE: <entity>.<op>` ([source trace](server.md#source-trace)). An operation with no marked route is not implemented. The same operation set must also have a test scenario ([testing](testing.md)): requiring only one lets an operation be implemented with no test, or tested with no endpoint.
- Request and response contracts are explicit per endpoint. Authentication and authorization requirements are explicit when in scope, enforced by the shared access enforcer.

### Validation, errors, and status codes

- Validation happens at the API boundary ([server](server.md#boundary-validation)) and is deterministic: the same input always fails the same way.
- Status codes are intentional and consistent across endpoints: happy path, validation failure, business-rule failure, not found, and conflict each return their own.
- **A business-rule rejection identifies the rule it violated** in a structured field (for example `error.rule`): the rule's concept id (its path minus `.md`), plus a readable reason. One rejection names exactly one rule. A bare status code or prose message cannot be asserted against; the structured field is what lets a test prove that the specific rule fired, not merely that something was refused.

### The OpenAPI contract

- `openapi.yaml` is generated from the real routes, never hand-written: each marked route contributes one operation, with path, method, parameters, request body, response schemas, status codes, and the security scheme when authentication is in scope. A hand-written document that is never regenerated drifts silently from the code, and it is the one consumers trust.
- Pin the OpenAPI version the document targets (for example `3.1.0`) once, in the generator's configuration.
- Validate the implementation against its own contract: a conformance test checks that real requests and responses match the generated schemas. A swagger page, a generated client, or contract-test scaffolding are optional extras.

### Proving it is real

A route that exists is not an API that works.

- **Endpoints**: for each declared operation, call the running application. Mutate, then read the record back with a separate request (or the database); the change must be there. The server log should show the request reach the data store (route, service, repository, query). Send an invalid call; it must be rejected with a sane status. An endpoint that responds but persists nothing, or serves canned data, is hollow.
- **Business rules**: for each rule, deliberately submit input that violates it. The application must reject it, and the bad state must not persist (read it back). A rule shown in the UI or the docs but never applied is decorative, not enforced.

## Checks

- Does each implemented capability expose its own boundary, with endpoints mapping to use cases and cross-capability access only through APIs?
- Does every entity operation, including lifecycle operations, have a route handler marked `// MDE: <entity>.<op>`, and the same operation set a test scenario?
- Are request and response contracts explicit per endpoint, without leaking persistence details?
- Are validation failures deterministic, with an API test covering one?
- Are status codes consistent, with API tests for the happy, validation-failure, rule-failure, and not-found or conflict paths?
- Do business-rule failures identify the violated rule in a structured field, with a test that asserts on that field?
- Is `openapi.yaml` generated from the real routes, with a pinned OpenAPI version, and is the implementation validated against it?
- Is every endpoint live (persists, with a data-store path in the log) and every business rule enforced (violation rejected and not persisted)?
