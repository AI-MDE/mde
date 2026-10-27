//! Application-owned, framework-independent business logic.
//! A Loco service adapter should resolve Principal from server-side identity;
//! this module deliberately accepts no untrusted request-provided authorization.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Principal {
    pub user_id: i64,
    pub department_id: i64,
    pub can_approve_salary: bool,
    pub approval_limit_cents: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Employee {
    pub id: i64,
    pub department_id: i64,
    pub salary_cents: i64,
    pub version: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SalaryError {
    Forbidden,
    InvalidSalary,
    Conflict,
    Missing,
}

pub fn authorize_salary_change(
    principal: &Principal,
    employee: &Employee,
    proposed_cents: i64,
) -> Result<(), SalaryError> {
    if proposed_cents < 0 {
        return Err(SalaryError::InvalidSalary);
    }
    if !principal.can_approve_salary
        || principal.department_id != employee.department_id
        || proposed_cents > principal.approval_limit_cents
    {
        return Err(SalaryError::Forbidden);
    }
    Ok(())
}

/// Called *inside a database transaction*, after loading and locking the
/// employee record using a query already scoped to the acting principal.
/// Adapter must update with version guard and insert an outbox event.
pub fn update_salary(
    principal: &Principal,
    mut employee: Employee,
    proposed_cents: i64,
    expected_version: i64,
) -> Result<Employee, SalaryError> {
    if employee.version != expected_version {
        return Err(SalaryError::Conflict);
    }
    authorize_salary_change(principal, &employee, proposed_cents)?;
    employee.salary_cents = proposed_cents;
    employee.version = employee.version.checked_add(1).ok_or(SalaryError::Conflict)?;
    Ok(employee)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn manager() -> Principal {
        Principal {
            user_id: 1, department_id: 10, can_approve_salary: true,
            approval_limit_cents: 15_000_000,
        }
    }
    fn employee() -> Employee {
        Employee { id: 1, department_id: 10, salary_cents: 7_000_000, version: 3 }
    }
    #[test]
    fn allows_same_department_within_limit() {
        let result = update_salary(&manager(), employee(), 8_000_000, 3).unwrap();
        assert_eq!(result.salary_cents, 8_000_000);
        assert_eq!(result.version, 4);
    }
    #[test]
    fn rejects_cross_department() {
        let mut other = employee();
        other.department_id = 11;
        assert_eq!(update_salary(&manager(), other, 8_000_000, 3), Err(SalaryError::Forbidden));
    }
    #[test]
    fn rejects_negative_salary() {
        assert_eq!(update_salary(&manager(), employee(), -1, 3), Err(SalaryError::InvalidSalary));
    }
    #[test]
    fn rejects_limit_exceeded() {
        assert_eq!(update_salary(&manager(), employee(), 15_000_001, 3), Err(SalaryError::Forbidden));
    }
    #[test]
    fn rejects_stale_version() {
        assert_eq!(update_salary(&manager(), employee(), 8_000_000, 2), Err(SalaryError::Conflict));
    }
    #[test]
    fn rejects_actor_without_permission() {
        let mut actor = manager();
        actor.can_approve_salary = false;
        assert_eq!(update_salary(&actor, employee(), 8_000_000, 3), Err(SalaryError::Forbidden));
    }
}
