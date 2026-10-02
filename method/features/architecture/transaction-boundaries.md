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

## Applicability

Applies where this structural or cross-cutting concern is relevant. An architectural technique is adopted explicitly in Specs; it does not override an existing Architecture or stack decision.

## External Standards

External standards are background references, not a declaration of compliance.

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
