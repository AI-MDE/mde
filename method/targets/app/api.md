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

What a good API looks like, and how to check it. The API is the integration boundary of each capability; it is built from the [API design](../design/api-design.md) (operations and access on entities) and the chosen [architecture](../../architecture/api.md).

It governs: The application's endpoints, their request and response contracts, and the generated `openapi.yaml`.

## Outputs

| Output | Where | When |
|---|---|---|
| Routes, services, types per capability | the capability's slice, as the stack lays it out | per implemented capability |
| Rule enforcement | the service of the operation the rule governs | per business rule |
| Authentication endpoints | the shared auth module | when authentication is in scope |
| `openapi.yaml` | generated from the routes | always |

## Composed behavior

### Annotations (notes on pages and records, for end users)  `[feature: annotations]`

The interface between the package's halves, mounted on the application's own API at `/api/annotations`, as the current user (the application's session):

| Request | Does |
|---|---|
| `GET /api/annotations?page=<route>` | the notes on a page the user can see |
| `GET /api/annotations?entity=<Entity>&id=<id>` | the notes on a record the user can see |
| `GET /api/annotations` | every note the user can see, newest first |
| `POST /api/annotations` | create: `{ target, text, visibility }` |
| `PATCH /api/annotations/<id>` | change `text` or `visibility` (author), or `status` (anyone who sees it) |
| `DELETE /api/annotations/<id>` | delete (author) |

A note is `{ id, target, text, visibility: "private" | "shared", status: "open" | "resolved", author: { id, name }, createdAt, updatedAt }`. Its `target` is `{ page, selector?: { id?, testid?, path? }, entity?, recordId? }`: a page and an element on it, or a record. Refusals are `403` (not allowed) and `404` (not found, or not visible to this user), with the reason in the body.

**The ports the application supplies to the back half:**

- `currentUser(request)` → `{ id, name }`, from the application's own sign-in.
- `canView(user, target)` → whether the user may see that page or record, by the application's own authorization; a shared note is visible only to users who can view its target.
- `store`: the notes' persistence, a table in the application's database (the package provides its migration) or the application's JSON store.

**The mount the front half needs:** `mountAnnotations({ apiBase, getContext })`, where `getContext()` returns the current `{ page, entity?, recordId? }`; the shell provides the Annotate control's place and the count.

### Bookmarks (a user's quick access to records)  `[feature: bookmarks]`

Mounted on the application's own API at `/api/bookmarks`, as the current user; bookmarks are always the current user's own:

| Request | Does |
|---|---|
| `GET /api/bookmarks` | the user's bookmarks, newest first: `[{ entity, recordId, label, available, createdAt }]` |
| `GET /api/bookmarks?entity=<Entity>&id=<id>` | whether this record is bookmarked |
| `PUT /api/bookmarks/<Entity>/<id>` | bookmark it (repeating it changes nothing) |
| `DELETE /api/bookmarks/<Entity>/<id>` | remove it |

A `PUT` for an entity that does not declare `bookmark`, or a record the user cannot view, is refused (`400`, `403`).

**The ports the application supplies:** `currentUser(request)` → `{ id, name }`; `canView(user, entity, recordId)` by its own authorization; `label(entity, recordId)` → the record's display label (or nothing when it no longer exists); and `store`, a table in its database (the package provides its migration).

**The mount:** `mountBookmarks({ apiBase })` gives the shell its Bookmarks entry; `bookmarkToggle({ entity, recordId })` renders the toggle on a record's page.

### Business-rule responses  `[feature: business-rule-responses]`

- **A business-rule rejection identifies the rule it violated** in a structured field (for example `error.rule`): the rule's concept id (its path minus `.md`), plus a readable reason. One rejection names exactly one rule. A bare status code or prose message cannot be asserted against; the structured field is what lets a test prove that the specific rule fired, not merely that something was refused.

- **Business rules**: for each rule, deliberately submit input that violates it. The application must reject it, and the bad state must not persist (read it back). A rule shown in the UI or the docs but never applied is decorative, not enforced.

### Capability API boundary  `[feature: capability-api-boundary]`

- Each implemented capability exposes its own API boundary; its endpoints map to its use cases and entity operations, not to arbitrary database operations. Cross-capability access goes through APIs or defined interfaces, never another capability's internals. APIs do not expose persistence details.
- **Every entity operation has an endpoint**: each operation a role may perform, create, read, update, delete and lifecycle (submit, approve, close, cancel), is implemented by a route handler that declares it with the inline marker `// MDE: <entity>.<op>` ([source trace](../../features/server/source-trace-header.md)). An operation with no marked route is not implemented. The same operation set must also have a test scenario ([testing](testing.md)): requiring only one lets an operation be implemented with no test, or tested with no endpoint.

A route that exists is not an API that works.

- **Endpoints**: for each declared operation, call the running application. Mutate, then read the record back with a separate request (or the database); the change must be there. The server log should show the request reach the data store (route, service, repository, query). Send an invalid call; it must be rejected with a sane status. An endpoint that responds but persists nothing, or serves canned data, is hollow.

### Endpoint contracts  `[feature: endpoint-contracts]`

- Request and response contracts are explicit per endpoint. Authentication and authorization requirements are explicit when in scope, enforced by the shared access enforcer.

### OpenAPI contract  `[feature: openapi-contract]`

- `openapi.yaml` is generated from the real routes, never hand-written: each marked route contributes one operation, with path, method, parameters, request body, response schemas, status codes, and the security scheme when authentication is in scope. A hand-written document that is never regenerated drifts silently from the code, and it is the one consumers trust.
- Pin the OpenAPI version the document targets (for example `3.1.0`) once, in the generator's configuration.
- Validate the implementation against its own contract: a conformance test checks that real requests and responses match the generated schemas. A swagger page, a generated client, or contract-test scaffolding are optional extras.

### Request/response validation  `[feature: request-response-validation]`

- Validation happens at the API boundary ([server](../../features/server/boundary-validation.md)) and is deterministic: the same input always fails the same way.

### Status code discipline  `[feature: status-code-discipline]`

- Status codes are intentional and consistent across endpoints: happy path, validation failure, business-rule failure, not found, and conflict each return their own.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/api.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
