---
type: architecture
---

# Persistence Architecture

## Persistent model follows business needs

Persistent structures should faithfully support the entities, relationships, invariants, and query needs expressed by the business/application model. They need not mechanically mirror domain objects one-to-one.

## Reproducible evolution

Persistent-schema changes must be reproducible and versioned where the selected persistence technology requires schema evolution. Production changes should not depend on undocumented manual edits.

## Keys and constraints

Use stable identity and persistence constraints where they protect true data invariants. Referential integrity, uniqueness, required relationships, and equivalent invariants should be enforced at the strongest practical layer supported by the chosen technology.

## Persistence boundary

Application behavior should access persistence through a clear boundary rather than embedding storage mechanics throughout transport, presentation, or domain code.

The concrete pattern used for that boundary—repositories, gateways, data mappers, direct adapters, or another approach—is a project design choice.

Business rules remain outside persistence infrastructure unless the rule is inherently a storage invariant or persistence concern.

Connection management, bootstrap, migration/evolution, and other persistence infrastructure concerns should be centralized rather than duplicated across features.

## Audit history

Business-significant changes that require accountability should have an audit strategy capable of identifying what changed, when, and by whom. Operational logs are not a substitute for required business audit history.

## Seed and reference data

Provide reproducible seed or reference data when the application requires known values to run, demonstrate, or test meaningful behavior. Sample data should not be introduced into production unless it is genuine production reference data.

## Runnable setup

A developer or deployment process should be able to establish the required persistence state reproducibly, including schema evolution and required reference data.

## Storage vs other models

Persistence models, domain models, external contracts, and UI/view models may differ. Do not distort business or UI models merely to mirror storage representation.
