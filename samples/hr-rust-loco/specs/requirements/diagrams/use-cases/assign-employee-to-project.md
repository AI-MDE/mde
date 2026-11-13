---
type: use-case-behavior-diagram
title: Assign employee to project behavior
---

# Assign employee to project

```mermaid
flowchart TD
 Submit[Coordinator submits request] --> Employee[Employee decision with comments]
 Submit --> Manager[Manager decision]
 Employee --> Both{Both approved?}
 Manager --> Both
 Both -->|Yes| Client[Client agrees rate and start date]
 Client --> Validate[Recheck dates and capacity]
 Validate --> Confirm[Atomically confirm request and assignment]
 Employee -->|Reject| Reject[Rejected with history]
 Manager -->|Reject| Reject
 Client -->|Reject| Reject
 Submit -->|Cancel| Cancel[Cancelled with history]
```
