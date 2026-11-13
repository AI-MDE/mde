---
type: use-case
title: Assign employee to project
---

# Assign employee to project

## Goal

Obtain employee and manager approval in parallel, then client agreement to terms, and confirm one valid capacity commitment.

## Actors

- [Project Coordinator](../../../roles/project-coordinator.md) — submits and cancels proposals.
- [Employee](../../../roles/employee.md) — decides their assignment with comments.
- [People Manager](../../../roles/people-manager.md) — nominated employee manager decides capacity suitability.
- [Client Approver](../../../roles/client-approver.md) — selected project contact agrees terms.

## Trigger

A coordinator proposes an employee for project work.

## Preconditions

Employee, nominated manager, project and its client contact exist; employee and manager differ.

## Input

Responsibility, employee, manager, project, client contact, start/end dates, allocation, proposed rate, currency and rate basis. A decision supplies the version read, decision and comments; final approval explicitly agrees the terms.

## Context

Pending requests do not reserve capacity. Local demo actors select their role and person.

## Flow

1. Coordinator reads project, employee and contact information and submits an AssignmentRequest.
2. Employee and nominated manager review the same fixed terms independently, in either order. Employee supplies comments.
3. Once both approve, the request becomes Client approval.
4. Client contact reviews and approves the rate and start date explicitly.
5. System rechecks dates and available capacity and atomically records Confirmed, history and the ProjectAssignment.
6. Participants can inspect status, decisions and the complete history.

## Alternatives / Conditions

Any rejection closes the request without an assignment and requires a comment. The coordinator may cancel a pending request. Changed terms require a new request. A stale decision returns a conflict without losing prior decisions. If capacity or references are no longer valid, client approval is refused without recording approval or creating an assignment.

## Outcome

The request is confirmed with one assignment, rejected or cancelled without a commitment, or remains pending with its recorded decisions.

## Output

Request status, the three decisions, immutable history and, when confirmed, the assignment.

## Postconditions

No confirmation before all approvals; no duplicate assignment from repeated or concurrent decisions.

## Invoked Entity Operations

- [Project](../project/project.md) — Read
- [Employee](../../employee-records/employee/employee.md) — Read
- [ClientContact](../client/client-contact.md) — Read
- [AssignmentRequest](../assignment-request/assignment-request.md) — Read, Create, Update
- [ProjectAssignment](../project/project-assignment.md) — Read, Create (system result of final confirmation)

## Related Pages

[Assignment requests](../../../../design/page-set.md#requests)

## Behavior

[Behavior diagram](../../../diagrams/use-cases/assign-employee-to-project.md)
