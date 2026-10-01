---
type: feature
id: optimistic-locking
title: Optimistic locking
origin: mde
impacts:
  - persistence-design
  - persistence
  - server
  - api
default: n/a
---

# Optimistic locking

## Purpose

Concurrent updates to the same record must not silently overwrite each other. When an entity
is concurrently editable, it carries a **version** and updates are guarded by it — a stale
update is rejected, not lost.

## Applicability

Applies to persisted concepts and selected persistence concerns in scope. Object-specific selections belong to their owning concepts; Design chooses the realization within Architecture.

## Impact on persistence-design

An entity that is concurrently editable declares a **version field** in its `## Storage View`
(e.g. an integer `version` or a `row_version`/`updated_at` used as a concurrency token). The
design records which entities require optimistic locking and which token they use (the default
is no locking — it is opt-in per entity, with a reason when an editable entity omits it).

## Impact on persistence

The schema includes the version column; every UPDATE is conditioned on the version the client
read (`WHERE id = ? AND version = ?`) and **increments** it. A zero-row update result means the
record changed under the caller — a **conflict**, surfaced to the caller, never a silent
no-op. Migrations add the version column with a sane default for existing rows.

## Impact on server

The version-guarded UPDATE in the repository carries the inline marker
`// MDE: optimistic-locking — …` at the statement that guards + increments the version (see
`source-trace-header`), so the capability is **declared** at its implementation site, not
inferred from the SQL shape. Locking is a vertical slice — schema column → repository
guard/increment → service conflict → API 409 → a conflict test — and the repository site is the
anchor that must be marked.

## Impact on api

An update whose version no longer matches returns a **conflict** response (HTTP 409 or the
stack equivalent) carrying the current state, not a 200 — so the client can re-read and retry.
The API does not last-write-wins silently.

## Checks

- Does each concurrently-editable entity declare a version token in its `## Storage View`
  (or explicitly omit locking with a reason)?
  · evidence: entity Storage View vs. the editable-entity list
  · when: static
- Are UPDATEs version-guarded (conditioned on the read version, incrementing it) so a stale
  write is rejected rather than overwriting?
  · evidence: repository/SQL update path
  · when: static
- Does a version mismatch return a conflict response (not 200) carrying current state?
  · evidence: API conflict-path code + a `.capability` conflict scenario
  · when: static (code) + requires-environment (test run)
