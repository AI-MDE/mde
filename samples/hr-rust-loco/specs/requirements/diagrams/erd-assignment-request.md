---
type: logical-data-model-diagram
title: AssignmentRequest logical data model
---

# AssignmentRequest logical data model

```mermaid
erDiagram
 AssignmentRequest }o--|| Employee : employee
 AssignmentRequest }o--|| Employee : manager
 AssignmentRequest }o--|| Project : project
 AssignmentRequest }o--|| ClientContact : clientContact
 AssignmentRequest ||--o| ProjectAssignment : confirms
```
