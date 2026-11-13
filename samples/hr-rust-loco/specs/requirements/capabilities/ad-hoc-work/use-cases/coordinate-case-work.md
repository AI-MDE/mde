---
type: use-case
title: Coordinate case work
---

# Coordinate case work

## Goal

People can agree and track the follow-up work needed for a business situation, with clear responsibility and a dated discussion.

## Actors

- [HR Administrator](../../../roles/hr-administrator.md) — primary actor when employee records need follow-up.
- [People Manager](../../../roles/people-manager.md) — primary actor when performance discussions need follow-up.
- [Project Coordinator](../../../roles/project-coordinator.md) — primary actor when client or project work needs follow-up.

Each role may independently initiate and maintain a shared case. An Employee or ClientContact is an assignee, not automatically a login user or a recipient of a notification.

## Trigger

A business situation requires work that has no predefined process.

## Preconditions

The user has selected an application role; referenced records exist. Opening a related record remains subject to its original read permission.

## Objects involved

- Driving: the business situation, represented by a case (a WorkItem of type Case) and the Links to the existing business records it is about.
- Result: tasks (WorkItems under the case), their Responsible Assignments and append-only Comments.
- Supporting: the WorkItemType and AssignmentType lists; Employees and ClientContacts available for assignment.
- Impacted: a task becomes completed; the linked business records are not changed by completing work.

## Flow

1. The user creates or selects a named case; the system shows its tasks.
   - [WorkItem](../../../../../method/optional-features/collaboration/work-items.md) — Read, Create, Update, Tree
   - [WorkItemType](../../../../../method/optional-features/collaboration/work-items.md) — Read
2. The user links relevant business records; the system validates each and keeps it on the case.
   - [Link](../../../../../method/optional-features/collaboration/work-items.md) — Read
   - [WorkItem](../../../../../method/optional-features/collaboration/work-items.md) — Link
3. The user adds a task under the case, of type Task or Follow-up; the system records it open, with its creation date.
   - [WorkItem](../../../../../method/optional-features/collaboration/work-items.md) — Create
4. The user selects an Employee or ClientContact as Responsible, or leaves the task unassigned; the system records the assignment, ending any earlier one.
   - [Employee](../../employee-records/employee/employee.md) — Read
   - [ClientContact](../../project-assignments/client/client-contact.md) — Read
   - [AssignmentType](../../../../../method/optional-features/collaboration/work-items.md) — Read
   - [Assignment](../../../../../method/optional-features/collaboration/work-items.md) — Read, Assign, Unassign
5. The user views or edits the task, changes its type, and adds comments; the system keeps each comment with its author and creation date.
   - [WorkItem](../../../../../method/optional-features/collaboration/work-items.md) — Read, Update, Reclassify
   - [Comment](../../../../../method/optional-features/collaboration/comments.md) — Read, Add
6. The user completes a task; the system records it completed with its completion date, keeping the rest of the case work.
   - [WorkItem](../../../../../method/optional-features/collaboration/work-items.md) — Complete

## Alternatives / Conditions

- **At 2, the record is missing, of a kind the case may not link, or already linked** — The system refuses the link and keeps the case → back to 2.
- **At 3 or 5, required text is blank** — The system refuses the change and keeps the entered text → back to that step.
- **At 3 or 5, the task would not sit directly under a case** — The system refuses it ([Case structure](../business-rules/case-structure.md)) → back to that step.
- **At any step, the user cancels an unsaved form** — That change is discarded; earlier saved work remains → **Deferred**.
- **At 6, other work remains** — The case remains open for further tasks → **Partially resolved**.

## Outcome

- **Tracked** — The situation has explicit tasks, responsibility and discussion; completed work has its completion date. Completing tasks does not complete the case.
- **Deferred** — Existing work remains available without the cancelled change.
- **Partially resolved** — Completed tasks coexist with tasks that are still open.

## Invoked Entity Operations

- [WorkItem](../../../../../method/optional-features/collaboration/work-items.md) — Read, Create, Update, Tree, Link, Reclassify, Complete
- [WorkItemType](../../../../../method/optional-features/collaboration/work-items.md) — Read
- [Link](../../../../../method/optional-features/collaboration/work-items.md) — Read
- [AssignmentType](../../../../../method/optional-features/collaboration/work-items.md) — Read
- [Assignment](../../../../../method/optional-features/collaboration/work-items.md) — Read, Assign, Unassign
- [Comment](../../../../../method/optional-features/collaboration/comments.md) — Read, Add
- [Employee](../../employee-records/employee/employee.md) — Read
- [ClientContact](../../project-assignments/client/client-contact.md) — Read

## Behavior

[Behavior diagram](../../../diagrams/use-cases/coordinate-case-work.md)

## Acceptance conditions

- A case can link a project, an assignment and a review together without copying their business data.
- An unassigned task is created; assigning an employee and later a contact as Responsible leaves the contact responsible and the employee's assignment ended.
- Completion sets the completion date once; completed work is not reopened in this use case.
- Comments remain separate immutable entries with a system-recorded author and date.
