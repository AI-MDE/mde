---
type: concept-type
title: Capability Design
description: How one capability's entities and operations are realized, stated as the design catalog's terms.
icon: 🛠️
---

# Capability Design

A Capability Design states how a [Capability](../requirements/capability.md)'s entities and their operations are realized, in the terms of the application's [Design Catalog](design-catalog.md): which terms each entity and each operation applies, with their options, and the entity's storage names where they differ from the convention. It holds no prose. Its rules and checks are in the [application-design](../../targets/design/application-design.md) and [persistence-design](../../targets/design/persistence-design.md) Targets.

## Location

One file per capability: `specs/design/capabilities/<capability>/design.json`, beside the capability's design overview. An entity's design is in the design of the capability its ABE belongs to.

## Structure

```json
{
  "type": "capability-design",
  "capability": "service-request-management",
  "entities": {
    "ServiceRequest": {
      "terms": { "concurrency.version": {}, "history.status": {}, "index": { "columns": [["status", "scheduled_date", "id"]] } },
      "operations": {
        "assign": { "delegates": { "to": "ServiceRequestAssignment.create" }, "guard": { "rule": "each technician holds every required skill" } }
      }
    },
    "StatusHistory": { "terms": { "record.immutable": {} }, "storage": { "table": "status_history" } },
    "ServiceType": { "terms": { "unique": { "columns": [["name"]] } } }
  }
}
```

- **terms**: the entity terms the entity applies beyond the catalog's defaults, each with its options (`{}` for none).
- **operations**: for each operation, by the name the entity declares (`assign`, `assignSkill`), the operation terms it applies beyond the defaults.
- **storage**: only what differs from the catalog's naming convention: `table`, `columns` (attribute → column), and `extra` (column → term) for a column no attribute or term gives.

An entity that only takes the defaults is `{}`, or left out. Who may run an operation is not here: it is the [Authorization](authorization.md), derived from the use cases. The reasons behind a design are in `specs/design/design-decisions.md`.

## Relationships

- It realizes the [Entities](../requirements/entity.md) of one [Capability](../requirements/capability.md).
- It applies the [Design Catalog](design-catalog.md)'s terms; `mde verify` checks that every term exists, applies to what it is applied to, and takes only its options, and that every entity, operation, and delegation is real.
- With the catalog's naming convention, it gives each entity's storage: the [Data Model](data-model.md).
