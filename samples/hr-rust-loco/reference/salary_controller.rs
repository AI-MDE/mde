//! Integration blueprint for generated src/controllers/salaries.rs.
//! A real controller must derive Principal using Loco JWT and persisted
//! membership/permission rows. The code here deliberately avoids inventing
//! an insecure identity lookup or trusting user-supplied authorization.
//!
//! Route: POST /api/employees/:id/salary
//! Payload: { "salary_cents": 8000000, "expected_version": 3 }
//! Workflow:
//!  1. JWT verification through Loco's authentication middleware.
//!  2. Resolve actor from verified claims + database-backed roles/department.
//!  3. Invoke services::salary_transaction::approve_salary(&ctx.db, &principal,
//!     id, payload.salary_cents, payload.expected_version).await.
//!  4. Map Missing=>404, Forbidden=>403, Conflict=>409,
//!     InvalidSalary=>400, DB failure=>500 without leaking internal SQL.
//!  5. Return 200 only after committed transaction.
//!
//! Do not publish an event directly before commit. Consume outbox_events with
//! retry and idempotency after commit. Do not expose approval_limit_cents or
//! department_id as request body fields.
