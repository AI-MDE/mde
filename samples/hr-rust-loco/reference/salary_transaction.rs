//! Integrate this file as src/services/salary_transaction.rs inside generated Loco app.
//! The database operations and outbox insert execute in ONE transaction.
//! Use the authenticated principal resolved from trusted server-side identity.
use loco_rs::prelude::*;
use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseConnection, DatabaseTransaction, Statement, TransactionTrait, TryGetable};
use serde_json::json;
use super::salary::{Principal, SalaryError};

#[derive(Debug)]
pub enum ApproveError {
    Rejected(SalaryError),
    Database(sea_orm::DbErr),
}
impl From<sea_orm::DbErr> for ApproveError {
    fn from(e: sea_orm::DbErr) -> Self { Self::Database(e) }
}

fn sql(tx: &DatabaseTransaction, query: &'static str, values: Vec<sea_orm::Value>) -> Statement {
    Statement::from_sql_and_values(tx.get_database_backend(), query, values)
}

/// Server-side principal must come from a verified session + DB-backed roles.
/// Never trust a department_id or approval limit supplied by an HTTP client.
/// Transaction strategy: lock employee via FOR UPDATE; prevent cross-department
/// reads at the SQL predicate; validate and write, audit, outbox; then commit.
pub async fn approve_salary(
    db: &DatabaseConnection,
    principal: &Principal,
    employee_id: i64,
    new_salary_cents: i64,
    expected_version: i64,
) -> Result<(), ApproveError> {
    if !principal.can_approve_salary
        || new_salary_cents < 0
        || new_salary_cents > principal.approval_limit_cents
    {
        return Err(ApproveError::Rejected(SalaryError::Forbidden));
    }
    let tx = db.begin().await?;
    // IMPORTANT: $2 department scoping before row access, including FOR UPDATE.
    let row = tx.query_one(sql(&tx,
       "SELECT id, salary_cents, version FROM employees WHERE id=$1 AND department_id=$2 FOR UPDATE",
       vec![employee_id.into(), principal.department_id.into()],
    )).await?;
    let row = row.ok_or(ApproveError::Rejected(SalaryError::Missing))?;
    let previous: i64 = row.try_get("", "salary_cents")?;
    let version: i64 = row.try_get("", "version")?;
    if version != expected_version {
        return Err(ApproveError::Rejected(SalaryError::Conflict));
    }
    let result = tx.execute(sql(&tx,
       "UPDATE employees SET salary_cents=$1, version=version+1 WHERE id=$2 AND department_id=$3 AND version=$4",
       vec![new_salary_cents.into(), employee_id.into(), principal.department_id.into(), expected_version.into()],
    )).await?;
    if result.rows_affected() != 1 {
        return Err(ApproveError::Rejected(SalaryError::Conflict));
    }
    tx.execute(sql(&tx,
       "INSERT INTO salary_change_audit(employee_id,actor_user_id,previous_salary_cents,updated_salary_cents) VALUES($1,$2,$3,$4)",
       vec![employee_id.into(), principal.user_id.into(), previous.into(), new_salary_cents.into()],
    )).await?;
    let payload = json!({"employee_id": employee_id, "actor_user_id": principal.user_id, "previous_salary_cents": previous, "salary_cents": new_salary_cents});
    tx.execute(sql(&tx,
       "INSERT INTO outbox_events(aggregate_type,aggregate_id,event_type,payload) VALUES('Employee',$1,'salary.changed',$2)",
       vec![employee_id.into(), payload.into()],
    )).await?;
    tx.commit().await?;
    Ok(())
}
