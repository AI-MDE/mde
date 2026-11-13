---
type: role
title: HR Administrator
---

# HR Administrator

## Purpose

Owns accurate employee identity and employment records.

## Responsibilities

Establish employee records from HR-supplied information and correct identity, contact and employment details without invalidating commitments. Supplies names, work email, job titles and employment dates.

## Critical Success Factors

All three factors are daily snapshots over employees whose startDate is on or before today and whose endDate is absent or on or after today (inclusive). Today is the UTC calendar date. Target: 100%; On target at 100%, Missed below 100%. With no eligible employees, show No applicable records rather than 100%. These completeness indicators do not prove accuracy, delivery of email or absence of missing employees.

| Factor | Measure | Target / trouble | Action |
|---|---|---|---|
| Recognizable employee records | Share of active Employee records with a nonblank fullName. | 100%; any incomplete record is Missed. | Correct the affected identity using [Correct employee details](../capabilities/employee-records/use-cases/correct-employee-details.md). |
| Reachable colleagues | Share of active Employee records with nonblank email. | 100%; any missing email is Missed. | Supply the work address using [Correct employee details](../capabilities/employee-records/use-cases/correct-employee-details.md). |
| Clear employment context | Share of active Employee records with nonblank jobTitle. | 100%; any missing title is Missed. | Confirm and update the job title using [Correct employee details](../capabilities/employee-records/use-cases/correct-employee-details.md). |

## Related Capabilities

- [Employee records](../capabilities/employee-records/overview.md)

## Permissions / Constraints

Acts through the use cases below. Business responsibility does not imply unrestricted personnel-data access.

## Related Use Cases

- [Establish employee record](../capabilities/employee-records/use-cases/establish-employee-record.md)
- [Correct employee details](../capabilities/employee-records/use-cases/correct-employee-details.md)


## Ad-hoc case work

May [coordinate case work](../capabilities/ad-hoc-work/use-cases/coordinate-case-work.md): create and edit shared cases; link existing records; add, view, edit, reclassify, assign and complete tasks; read Employees and ClientContacts for assignment; add comments. Shared case access does not grant access to the original related business records.
