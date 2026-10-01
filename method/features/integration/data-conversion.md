---
type: feature
id: data-conversion
title: Governed data conversion
origin: mde
impacts:
  - integration
  - application-design
  - architecture
  - testing
  - documentation
default: off
---

# Governed data conversion

## Purpose

Move bounded existing/external datasets into an application's governed production model without
confusing conversion with schema migration, seed data, interactive import, or continuous ETL.
Every source record is explainable and every production application is controlled.

## Applicability

Applies to an actual external integration in scope. Resolve the selected contract and mechanism in the owning Integration specification.

## Impact on integration

An in-scope conversion has a versioned integration spec, source schemas, and an explicit mapping
contract. The contract covers identifiers, relationships, enums, units, timestamps/time zones,
nullability, defaults, normalization, ownership, and incompatible values. Executable tooling uses
one pipeline for `dry-run` and `load`; dry-run performs the complete parse/map/validate/dependency/
reconciliation path but opens no target write transaction.

The pipeline processes dependency groups in declared order, resolves references through stable
source keys, and assigns each input record exactly one outcome: `accepted`, `rejected`, or
`unchanged`. Rejects carry stable reason codes, source location, non-secret identifying context,
and remediation guidance. Loads are transactional at a declared batch boundary, idempotent by a
stable source-system + entity + source-key identity, restartable from durable checkpoints, and safe
to replay. Reports reconcile source totals to outcomes and include contract/mapping versions,
checksums, timestamps, mode, run id, and target identity without credentials.

Production cutover requires a clean preflight report, verified backup, explicit apply confirmation,
named rollback strategy, maintenance/write-control decision, post-load reconciliation, and an
operator sign-off. Evaluation applies only to an isolated target.

## Impact on application-design

Record `data-conversion` as an offline administrative job in the operations map and technology
axes. It uses the same PostgreSQL schema and configuration contract as the application but is not
reachable through normal request handling. The design names source-adapter, contract, mapping,
pipeline, target-adapter, report, and operator boundaries.

## Impact on architecture

Architecture and interaction diagrams show external files entering a source adapter, governed
conversion components, and the existing PostgreSQL boundary. Conversion never calls UI routes or
manufactures application-domain shortcuts. Target writes are parameterized SQL and transaction
boundaries are explicit. Reports/rejects are operational evidence, not business-table substitutes.

## Impact on testing

Tests cover contract version rejection, mapping and normalization, missing/invalid fields,
duplicates, broken references, dependency ordering, dry-run non-mutation, load, replay idempotence,
forced rollback, restart/checkpoint behavior, reject redaction, and exact source-to-outcome
reconciliation. At least one integration test runs against real PostgreSQL with the real schema.

## Impact on documentation

The operator guide documents source preparation, dry run, reject remediation, backup, confirmation,
load, reconciliation, resume, rollback, evidence retention, and source-adapter extension.

## Checks

- Does the conversion integration spec explicitly distinguish conversion from schema migration,
  seed data, interactive import, and continuous ETL, and declare source/mapping versions?
  · evidence: integration spec + source schemas + mapping contract
  · when: static
- Do dry-run and load share the complete parse/map/validate/reconcile path, with dry-run proven not
  to mutate target business tables?
  · evidence: source + integration test
  · when: requires-environment
- Is every input record reconciled exactly once as accepted, rejected, or unchanged with stable,
  actionable, non-secret evidence?
  · evidence: conversion report + tests
  · when: requires-environment
- Are loads transactional, idempotent, replay-safe, dependency-ordered, and restartable, with a
  forced failure proving rollback rather than partial acceptance?
  · evidence: real-PostgreSQL integration tests
  · when: requires-environment
- Does production application require clean preflight, verified backup, explicit confirmation,
  rollback strategy, post-load reconciliation, and operator sign-off?
  · evidence: CLI guards + operator guide + deployment verification
  · when: static
