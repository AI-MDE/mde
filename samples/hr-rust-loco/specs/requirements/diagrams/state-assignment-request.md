---
type: state-transition-diagram
title: AssignmentRequest states
---

# AssignmentRequest states

```mermaid
stateDiagram-v2
 [*] --> InternalApproval
 InternalApproval --> InternalApproval: first internal approval
 InternalApproval --> ClientApproval: both approved
 InternalApproval --> Rejected: reject
 InternalApproval --> Cancelled: cancel
 ClientApproval --> Confirmed: agree terms and validate
 ClientApproval --> Rejected: reject
 ClientApproval --> Cancelled: cancel
```
