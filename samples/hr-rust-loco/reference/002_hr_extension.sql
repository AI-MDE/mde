-- Reference PostgreSQL migration to adapt to SeaORM-generated schema.
-- Assumes generated employees and departments have bigint PKs; verify before use.
ALTER TABLE employees ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS salary_change_audit (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(id),
    actor_user_id BIGINT NOT NULL,
    previous_salary_cents BIGINT NOT NULL,
    updated_salary_cents BIGINT NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS outbox_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    aggregate_type TEXT NOT NULL,
    aggregate_id BIGINT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    dispatched_at TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events (created_at) WHERE dispatched_at IS NULL;
-- Authorization must use a DB-scoped predicate, e.g.
-- SELECT * FROM employees WHERE id=$1 AND department_id=$2 FOR UPDATE;
-- Then UPDATE employees SET salary_cents=$3, version=version+1
-- WHERE id=$1 AND department_id=$2 AND version=$4;
-- Check exactly one row changed; insert audit and outbox within same transaction.
