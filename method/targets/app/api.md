---
type: target
id: api
title: API
applies_when:
  - the work creates or changes endpoints or route handlers
  - a capability declares or changes its API boundary
stage: backend
needs:
  - backend
---

# API

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What a good API looks like, and how to check it. The API is the integration boundary of each capability; it is built from the [API design](../design/api-design.md) (operations and access on entities) and the chosen [architecture](../../architecture/overview.md#8-one-error-body).

It governs: The application's endpoints, their request and response contracts, and the generated `openapi.yaml`.

## Outputs

| Output | Where | When |
|---|---|---|
| Routes, services, types per capability | the capability's slice, as the stack lays it out | per implemented capability |
| Rule enforcement | the service of the operation the rule governs | per business rule |
| Authentication endpoints | the shared auth module | when authentication is in scope |
| `openapi.yaml` | generated from the routes | always |

## Evidence

The rows of the Evidence Package this Target owns: what `mde verify` measures and reports for it, each by its id. Tools take a row's title and what it proves from here.

| Row | Title | Proves | Needs |
|---|---|---|---|
| api-built | API built | Everything the server realizes (operations, use cases, rules, Features) has its code. | — |

## Composed behavior

### Business-rule responses  `[feature: business-rule-responses]`

- **A business-rule rejection identifies the rule it violated** in a structured field (for example `error.rule`): the rule's id ([Business Rule](../../metamodel/requirements/behavior/business-rule.md#identity): its name as an id when it is held in its entity's `## Rules`, else its file name), plus a readable reason. One rejection names exactly one rule. A bare status code or prose message cannot be asserted against; the structured field is what lets a test prove that the specific rule fired, not merely that something was refused.

- **Business rules**: for each rule, deliberately submit input that violates it. The application must reject it, and the bad state must not persist (read it back). A rule shown in the UI or the docs but never applied is decorative, not enforced.

### Capability API boundary  `[feature: capability-api-boundary]`

- Each capability's endpoints map to its use cases and entity operations, never to arbitrary database operations, and expose no persistence details.
- **Every entity operation a role may perform has an endpoint** (create, read, update, delete, and each lifecycle operation), whose handler declares it with the marker `// MDE: <entity>.<op>` ([source trace](../../features/server/source-trace-header.md)): `mde verify` counts the operations built by it. The same operations have scenarios ([testing](testing.md)).
- Call each endpoint on the running application: a mutation is read back by a separate request (or from the database), an invalid call is refused with the right status, and the log shows the request reach the database. One that responds but persists nothing is hollow.

### Endpoint contracts  `[feature: endpoint-contracts]`

- Request and response contracts are explicit per endpoint. Authentication and authorization requirements are explicit when in scope, enforced by the shared access enforcer.

### OpenAPI contract  `[feature: openapi-contract]`

- The OpenAPI document is produced from the routes and their types by the stack's tooling, never hand-written, with its version pinned; a conformance test checks real requests and responses against it.

### Request/response validation  `[feature: request-response-validation]`

- Validation happens at the API boundary ([server](../../features/server/boundary-validation.md)) and is deterministic: the same input always fails the same way.

### Status code discipline  `[feature: status-code-discipline]`

- Status codes are intentional and consistent across endpoints: happy path, validation failure, business-rule failure, not found, and conflict each return their own.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/api.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
