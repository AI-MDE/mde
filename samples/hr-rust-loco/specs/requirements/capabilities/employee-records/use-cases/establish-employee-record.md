---
type: use-case
title: Establish employee record
---

# Establish employee record

## Goal

The new employee has an identifiable record ready for reviews and assignments.

## Actors

- [HR Administrator](../../../roles/hr-administrator.md) — primary actor.

## Trigger

A new employee is joining and HR needs a record before staffing or reviews.

## Preconditions

The actor acts in the named business responsibility; referenced records must exist before an operation uses them.

## Flow

1. HR supplies the employee name and employment details.
2. HR reviews existing employees by name and details before confirming a new record.
3. HR confirms that this is a new employee and the system creates Employee.
4. HR sees the employee ready for reviews and assignments.

## Alternatives / Conditions

Invalid employment dates are refused; HR corrects and retries. Cancellation before confirmation makes no change.

## Outcome

The new employee has an identifiable record ready for reviews and assignments.

## Invoked Entity Operations

- [Employee](../employee/employee.md) — Read, Create

## Behavior

[Behavior diagram](../../../diagrams/use-cases/establish-employee-record.md)
