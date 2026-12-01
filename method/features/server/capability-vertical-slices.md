---
type: feature
kind: build
id: capability-vertical-slices
title: Capability vertical slices (source)
origin: mde
impacts:
  - server
default: n/a
---

# Capability vertical slices (source)

## Purpose

Each capability's code can be found, and the capabilities stay apart: a requirement can be followed into the code, and a change to one capability does not reach into another.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

- Each capability of the requirements has a folder, namespace, or module named for it that holds or leads to its code ([contract, item 1](../../architecture/overview.md#1-each-capabilitys-code-can-be-found)); how the layers sit inside or across capabilities is the architecture's, in the stack's idiom. Data access is in the data layer the architecture names, never in a route or a page.
- What several capabilities share is its own module, a compile-time boundary where the stack has one (a .NET project, a Rust crate, a workspace package): it never depends on a capability.
- A capability reaches another only through that capability's service or published interface, never its data access or internals.

Drive the running application and read its log: a mutation is visible through a separate read, and the log shows the request reach the database. A capability whose code is a pass-through, or returns canned rows, is hollow, however complete its files look.

## Verify

- `slices-live` [server · check] Is every slice live: mutations persist and the log shows the full route-to-query path (`mde verify`, Live slices row)?
  ```check
  Given the application has backend source
  Then the API suite's server log must show its requests, each with a correlation id
  ```
- `layers-kept` [server · ask] Does each capability have code of its own that can be found by its name (real code naming its entities, never a placeholder), with data access (the database driver, SQL) only in the data layer the architecture names, never in a route or page?
  ```check
  Given the application has backend source
  ```
- `shared-independent` [server · ask] Where the stack has compile-time modules, is the shared code its own module that every slice depends on and that depends on no slice?
- `slices-isolated` [server · ask] Does each slice reach another capability only through that capability's service, never importing its repository or other internals?

## Audit

- Is source organized by capability slice, with shared code factored out, one module per layer, thin routes, logic in services, and data access only in repositories?

Judge whether the server slice **does real work end to end** — route → service → repository →
database — not whether the files merely exist. Drive the running app and inspect its own log.

For each capability's operations: call the endpoint, then verify the effect **independently** —
a mutation (POST/PUT/PATCH/DELETE) must be visible via a separate read (GET or the db-report),
and the run's server log must show the request reaching route → service → repository / a real DB
query. A route that returns canned data, mutates nothing, or handles the request without touching
the database is a hollow slice that passes shape checks while doing nothing. Also check the layers
are real: a "service"/"repository" that is a pass-through with the logic inlined in the route, or a
repository that returns hardcoded rows instead of querying, is a slice in name only. Try an invalid
call — a bad payload should be rejected with a sane status, not swallowed.

Report each slice as **live** (persists + shows a real DB-backed route→service→repository path in
the log) or **hollow** (responds but nothing persists / no DB activity / layers are nominal). "The
route responds 200" and "the files are present" are not passes.

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on documentation

The Service/Repository `// MDE: <entity>.<op>` markers, together with the Route marker
(`capability-api-boundary`) and the UI panel's `operations:` list (the [operation coverage](../ui-shared/operation-coverage.md) Feature), are the
source the API side of [Coverage](../../metamodel/evidence/coverage.md) is derived from — the Entity ×
Operation × Layer grid that shows which layers implement each operation.

### Impact on architecture

Each capability's code can be found ([contract, item 1](../../architecture/overview.md#1-each-capabilitys-code-can-be-found)).
