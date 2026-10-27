# Schema and migration integration notes

The generated Loco scaffold must be examined before writing a migration:

- `employees.department_id` and `departments.id` must be compatible BIGINT IDs.
- `employees.salary_cents` must be BIGINT NOT NULL with a nonnegative check.
- `employees.version` must be BIGINT NOT NULL DEFAULT 0.
- `salary_change_audit` and `outbox_events` must be created by genuine SeaORM migrations, not runtime SQL executed on every startup.
- Authorization identity must come from Loco's verified JWT claims and persisted role/department membership.
- All salary updates and authorization predicates must occur inside the same transaction; concurrent writes must produce HTTP 409.
- Row-level query filtering belongs in the SQL query (not an in-memory filter of already loaded employees).
- Generic scaffold CRUD UPDATE endpoints must not permit bypassing salary authorization. Remove `salary_cents` from generic update DTOs or route those writes through the same approval service.
- Similarly, avoid leaking salaries through default generated list/detail routes; apply role-aware projections and query filters.
- The outbox dispatcher must support at-least-once delivery and idempotent consumers.

These are integration requirements; the initial bootstrap does NOT implement them automatically.
