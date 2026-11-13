---
type: entity
title: AssignmentRequest
---

# AssignmentRequest

## Purpose

One request holds the proposed assignment, all approval decisions, status and history. There is no separate Approval entity.

## Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
| id | uuid | Yes | Request identity. |
| version | integer | Yes | Optimistic concurrency version. |
| responsibility | string | Yes | Work proposed for this employee. |
| startDate | date | Yes | Proposed and, on confirmation, agreed first day. |
| endDate | date | Yes | Last assigned day, inclusive. |
| allocationPercent | decimal | Yes | Capacity percentage greater than zero and at most 100. |
| rate | decimal | Yes | Positive client billing rate. |
| currency | string | Yes | Three-letter uppercase currency code. |
| rateBasis | enum | Yes | hour, day |
| status | enum | Yes | Internal approval, Client approval, Confirmed, Rejected, Cancelled |
| employeeDecision | enum | Yes | Pending, Approved, Rejected |
| managerDecision | enum | Yes | Pending, Approved, Rejected |
| clientDecision | enum | Yes | Pending, Approved, Rejected |
| history | text | Yes | System-maintained append-only JSON history of submission and decisions; actor, time, comments, resulting status and agreed terms. |

**Display label:** responsibility startDate

## Relationships

| Related | Role | Cardinality | Kind | Cascade | Description |
|---|---|---|---|---|---|
| [Project](../project/project.md) | project | 1 | reference | delete: restrict; update: none | Project under consideration. |
| [Employee](../../employee-records/employee/employee.md) | employee | 1 | reference | delete: restrict; update: none | Employee being assigned. |
| [Employee](../../employee-records/employee/employee.md) | manager | 1 | reference | delete: restrict; update: none | Employee manager nominated by the coordinator in this local demo. |
| [ClientContact](../client/client-contact.md) | client contact | 1 | reference | delete: restrict; update: none | Contact belonging to the project and client. |
| [ProjectAssignment](../project/project-assignment.md) | assignment | 0..1 | reference | delete: restrict; update: none | Confirmed capacity commitment, produced atomically. |

## Operations

- **Read** — View a request and its history; approvers see their own requests, and clients see only requests that have reached their stage.
- **Create** — Coordinator submits fixed terms; opens employee and manager decisions together.
- **Update** — Record an assigned person's approval or rejection, or the coordinator's cancellation, with the version read. Only named decisions are accepted.

## States

- **Internal approval** — Employee and manager decisions are available in parallel.
- **Client approval** — Both internal decisions approved; client may decide.
- **Confirmed** — Client agreed the rate and start date and capacity was committed.
- **Rejected** — An approver declined; no assignment created.
- **Cancelled** — Coordinator withdrew the pending request.

## Transitions

- Internal approval → Client approval: Update
- Internal approval → Rejected: Update
- Internal approval → Cancelled: Update
- Client approval → Confirmed: Update
- Client approval → Rejected: Update
- Client approval → Cancelled: Update

## Rules

- **Assignment approval sequence** — Employee and manager approve in either order. Only their two approvals unlock client approval. An employee decision and every rejection require comments. A selected approver decides only their own stage, once. Client approval explicitly accepts the recorded rate, currency, basis and start date. Terms and prior history cannot be edited. A changed proposal is cancelled and resubmitted. Every change appends server time, actor, decision, comments and status; stale versions and closed requests refuse further decisions. Pending requests reserve no capacity. Final confirmation rechecks references, dates and capacity and creates exactly one assignment atomically with request status/history.
- [Assignment commitment](../../../rules/assignment-commitment.md)

## Notes

For this local demo, the coordinator nominates the manager and client contact; approvers select a demo role and person. This is not production identity authentication. Rate is a client billing rate, not employee pay. Existing confirmed assignments are preserved.
