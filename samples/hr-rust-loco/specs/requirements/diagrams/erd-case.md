---
type: diagram
title: Case and tasks
---

# Case and tasks

```mermaid
erDiagram
 WorkItemType ||--o{ WorkItem : "is the type of"
 WorkItem |o--o{ WorkItem : "parent of (a case of its tasks)"
 WorkItem ||--o{ Link : "is about"
 WorkItem ||--o{ Assignment : involves
 AssignmentType ||--o{ Assignment : "is the type of"
 WorkItem ||--o{ Comment : "discussed in"
```

The concepts are the [work-items](../../../method/optional-features/collaboration/work-items.md) Feature's. A case is a WorkItem of type Case at the top; its tasks are WorkItems directly under it. A Link's target is an existing Employee, Client, Project, ProjectAssignment, PerformanceReview or ClientContact, without copying business data. An Assignment's assignee is an Employee or a ClientContact; a task has at most one active Responsible. A Comment is about one work item.
