---
type: target
id: TARGET-PERSISTENCE
title: persistence
applies_when:

requires:
  - testing
  - documentation
inputs:
  - tech-stack
  - derived: from tech-stack — the database it selects, reachable, plus its connection string
---

# persistence

## Purpose

Persistence must reflect the entity model without making entities artificially owned by one capability.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| migration | schema-migration | db/migrations/{n}_{name}.up.sql | — | always |
| repository | data-access-implementation | src/server/{cap}/{Cap}Repository.{srcExt} | business-capability | always |
| seed-data | seed-dataset | db/seeds/{n}_seed.sql | — | always |
| rule-enforcement | rule-enforcement-implementation | src/server/{cap}/{Cap}Repository.{srcExt} (constraint) | business-rule | always |
| db-report | _(target-native)_ | reports/evidence/db-report.json | — | always |

**`db-report.json` is the proof the database actually exists** — a captured `mde:db-report`
run against the live `DATABASE_URL` (health + schema summary + detail). It is a **required
output**, so a persistence work's manifest must contain it and the verifier's mandated-output
gate fails when it is missing: a work cannot claim it built persistence while having no evidence
the database is real and reachable. Its health section must show `pass` and its summary must
list the tables the work's migrations declare — a report showing `fail`, or an empty schema
where migrations should have produced tables, is a blocker, not a satisfied output.

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [audit-history](../../features/persistence/audit-history.md)
- [authentication](../../features/architecture/authentication.md)
- [business-event-recording](../../features/architecture/business-event-recording.md)
- [constraints-and-keys](../../features/persistence/constraints-and-keys.md)
- [entity-model](../../features/business-requirements/entity-model.md)
- [meaningful-seed-data](../../features/persistence/meaningful-seed-data.md)
- [optimistic-locking](../../features/persistence/optimistic-locking.md)
- [persistence-integration-test](../../features/persistence/persistence-integration-test.md)
- [repository-pattern](../../features/architecture/repository-pattern.md)
- [runnable-migrate-seed](../../features/persistence/runnable-migrate-seed.md)
- [schema-from-entities](../../features/persistence/schema-from-entities.md)
- [storage-view-model](../../features/persistence/storage-view-model.md)
- [transaction-boundaries](../../features/architecture/transaction-boundaries.md)
- [versioned-migrations](../../features/persistence/versioned-migrations.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

