---
type: feature
id: transaction-boundaries
title: Transaction boundaries
origin: mde
impacts:
  - architecture
  - server
  - persistence
default: n/a
---

# Transaction boundaries

## Purpose

A use case that performs multiple writes either commits **all** of them or **none** — the
transaction boundary is explicit and owned by one layer, not scattered across repositories.

## External Standards

_Documentation only — traceability to external standards for review context. This section is_

- **arc42** — https://arc42.org/overview
  - ARC42-08 (Cross-cutting concepts)

## Impact on architecture

The **service / use-case layer owns the transaction**: a use case that mutates more than once
(or across repositories) opens a transaction, and all its writes participate in it. Repositories
**accept** a transaction/connection rather than each opening their own — so the boundary is the
business operation, not the individual query. Read-only use cases need none.

## Impact on server

Multi-write use cases are wrapped in a single transaction (the stack's mechanism — a
`withTransaction`/`unitOfWork` helper, a transactional service method, etc.); repository methods
take the active transaction/connection. A failure mid-way **rolls back** the whole unit; no
partial commit is left behind. Transactions are not opened in routes/controllers or held open
across user think-time.

## Impact on persistence

The repository layer participates in the caller's transaction (same connection) rather than
auto-committing per call, so the service's boundary is honoured at the database.

## Checks

- Does each multi-write use case run inside a single transaction owned by the service/use-case
  layer, with repositories participating (not each opening their own)?
  · evidence: service/use-case source + repository signatures
  · when: static
- Does a mid-operation failure roll back the whole unit (no partial commit), with no transaction
  opened in routes or held across user think-time?
  · evidence: transaction-handling source + a failure-path test
  · when: static (code) + requires-environment (failure test)

Verification predicate (specification for a future collector; not executable):

```text
# serviceBlob = the concatenated source of the service layer (the stack's Service files).
# This check: a transaction must actually be USED in a service — a call to a helper
#   (withTransaction/unitOfWork/…) or a request context carrying it (ctx.tx, tx.query).
#   A helper merely DEFINED in db.ts that no service calls doesn't count. Whether each
#   multi-write use case is atomic (rollback, repos participating) is the [ASK] below.
#
# This one is MATCHES, not NOT MATCHES — it is FAIL-CLOSED, so an idiom missing from this
# list is not a silent no-op like the NOT-MATCHES checks: it FAILS a correctly-written
# service for using its own language. Python's `with session.begin():` and
# `async with db.transaction():` scored false here, so a correct FastAPI service was
# reported as having no transaction at all. Any stack added to the templates MUST have its
# transaction idiom added here at the same time.
WHEN  "persistence" IN $scope.loaded
THEN  $scope.serviceBlob MATCHES "(withTransaction|unitOfWork|beginTransaction|runInTransaction|BeginTransaction|BeginTransactionAsync)\s*[(<]|\b(ctx|context)\.(tx|trx|transaction|connection)\b|\b(tx|trx)\.(query|commit)\b|\b(with|async with)\s+[\w.]*(session|db|conn|connection|engine)\.(begin|transaction)\s*\(|\bsession\.begin(_nested)?\s*\(|\bSaveChangesAsync\s*\(|\bTransactionScope\b"
  ELSE "no transaction is used in the service layer (a helper/context.tx may be defined but no use case wraps its writes) — multi-write use cases are not atomic; see transaction-boundaries + the request-context pattern"
```

Verification predicate (specification for a future collector; not executable):

```text
# Judgment layer: the boundary is correct, not just present.
WHEN  "persistence" IN $scope.loaded
ASK   "Does each MULTI-WRITE use case run inside ONE transaction owned by the service/use-case layer (repositories accept the active connection, not each opening their own), with a mid-operation failure rolling back the whole unit and no transaction opened in routes or held across user think-time?"
```
