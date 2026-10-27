Feature: HR salary approval
  Scenario: Manager approves own-department salary change
    Given an authenticated manager for department A with approval permission
    And an employee in department A
    When the manager approves an increase within their approval ceiling
    Then the employee salary and version change atomically
    And an audit record and outbox event exist

  Scenario: Cross-department operations are denied
    Given a manager in department A
    And an employee in department B
    When the manager requests that employee or approves their salary
    Then no confidential employee data is returned
    And no employee record is changed

  Scenario: Concurrent edits are rejected
    Given an employee at version 2
    When a salary update is requested with expected version 1
    Then the API returns a conflict
    And the salary remains unchanged

  Scenario: Failure rolls back all writes
    Given a manager authorized to approve a change
    When persisting the outbox event fails inside the transaction
    Then the salary, audit and outbox changes all roll back
