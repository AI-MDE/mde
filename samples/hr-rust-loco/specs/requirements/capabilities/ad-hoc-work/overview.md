---
type: capability
title: Ad-hoc Work
---

# Ad-hoc Work

## Purpose

Coordinate follow-up work around a shared case, adding and assigning tasks as the need arises.

## Scope

A case is a work item at the top of its own tree; its tasks are the work items directly under it. A case links the existing business records it is about, and each task has at most one responsible Employee or ClientContact and a dated, append-only discussion. No process definition, sequencing, case closure, notification delivery or approval execution is implied. Cases are shared between the three demonstration roles; opening a linked record still needs that record's own read permission.

## ABEs

None of its own: its concepts are those the [work-items](../../../../method/optional-features/collaboration/work-items.md) Feature contributes (WorkItem, WorkItemType, Assignment, AssignmentType, Link) and the Comment of [comments](../../../../method/optional-features/collaboration/comments.md), which it uses. It reads [Employee](../employee-records/employee/employee.md) and [ClientContact](../project-assignments/client/client-contact.md) as assignees.

## Use Cases

- [Coordinate case work](use-cases/coordinate-case-work.md)

## Rules

- [Case structure](business-rules/case-structure.md)
- [Single responsible](business-rules/single-responsible.md)

## Features

- work-items: { "about": { "records": ["Employee", "Client", "Project", "ProjectAssignment", "PerformanceReview", "ClientContact"], "design": [] }, "workItems": { "maxDepth": 2 }, "comments": { "records": ["WorkItem"], "design": [] }, "assignees": { "users": false, "roles": false, "records": ["Employee", "ClientContact"], "agents": [] }, "lists": { "administeredBy": null } }

### Extends WorkItem

Glossary: a work item of type Case is a **case**; one of type Task or Follow-up under a case is a **task** (formerly an activity). Its completion time (`completedAt`) is the task's processed date.

Rules: [Case structure](business-rules/case-structure.md).

### Extends Assignment

Rules: [Single responsible](business-rules/single-responsible.md).

### Lists

WorkItemType:

| Code | Title | Description |
|---|---|---|
| Case | Case | A business situation whose follow-up work is coordinated. |
| Task | Task | A piece of follow-up work within a case. |
| Follow-up | Follow-up | A follow-up conversation or check within a case. |

AssignmentType:

| Code | Title | Description |
|---|---|---|
| Responsible | Responsible | The one Employee or ClientContact who does the work. |
| Candidate | Candidate | Someone who may take the work on. |

## Conceptual Data Model

[Case and tasks](../../diagrams/erd-case.md)
