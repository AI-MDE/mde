---
type: feature
kind: build
id: capability-api-boundary
title: Capability API boundary
origin: mde
impacts:
  - api
default: n/a
---

# Capability API boundary

## Purpose

Each capability exposes its own API boundary when implemented; endpoints map to capability use
cases, not random database operations.

## Applicability

Applies to exposed API operations and their contracts. Resolve protocols, error conventions and implementation techniques through the selected Architecture and API Design.

## External Standards

External standards are background references, not a declaration of compliance.

- **OpenAPI** — https://spec.openapis.org/oas/v3.2.0.html
  - API-OAS-01 (Paths and operations)

## Impact on api

- Each capability's endpoints map to its use cases and entity operations, never to arbitrary database operations, and expose no persistence details.
- **Every entity operation a role may perform has an endpoint** (create, read, update, delete, and each lifecycle operation), whose handler declares it with the marker `// MDE: <entity>.<op>` ([source trace](../server/source-trace-header.md)): `mde verify` counts the operations built by it. The same operations have scenarios ([testing](../../targets/app/testing.md)).
- Call each endpoint on the running application: a mutation is read back by a separate request (or from the database), an invalid call is refused with the right status, and the log shows the request reach the database. One that responds but persists nothing is hollow.

## Rationale

**Why an inline marker rather than inference.** Routes express operations as verb+path
(`router.post('/reviews/:id/submit')`), which carries no reliable link back to the operation id
— `submit` in the path is a convention, not a declaration. The marker is what ties a handler to
its operation without guessing, and it is what makes the coverage check mechanical rather than
a name-matching heuristic.

**Why it mirrors test coverage.** This is the API twin of the test-coverage requirement in
`gherkin-traceability`: the same operation set must appear in both places. Requiring only one
lets an operation be "implemented" with no test, or "tested" with no endpoint.

## Verify

- `every-operation-routed` [api · lint] Does every entity operation, including lifecycle operations, have a route handler marked `// MDE: <entity>.<op>`, and the same operation set a test scenario?

## Audit

- Does each implemented capability expose its own boundary, with endpoints mapping to use cases and cross-capability access only through APIs?

Judge whether each endpoint **does real work end to end**, not whether a route merely exists.
A route that returns hardcoded/canned data, or handles the request without ever touching the
database, is a shell that passes shape checks while doing nothing.

For each declared operation, call the endpoint against the running app and:

- **Mutate, then verify persistence independently.** POST/PUT/DELETE, then read the record
  back via a *separate* GET (or the DB report) — the change must be there. A write the next
  read can't see never reached the data store.
- **Confirm the data path in the log.** A real request should leave route → service →
  repository / a DB query in the server log. A response with no corresponding DB activity is
  serving canned data.
- **Try an invalid call.** A bad payload / missing field should be rejected with a sane
  status, not swallowed — a route that accepts anything isn't validating.

Report each endpoint as **live** (persists + shows a DB-backed path in the log) or **hollow**
(responds but nothing persists / no DB activity). "The route responds 200" is not a pass.

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on architecture

The API boundary is the only sanctioned cross-capability edge (see the architecture's layering ([overview](../../architecture/overview.md#1-each-capabilitys-code-can-be-found))); its
existence also flips that capability's pages to the real API (see `data-source-switch`).
