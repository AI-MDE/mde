---
type: role
title: Project Coordinator
---

# Project Coordinator

## Purpose

Prepares client projects and commits capacity within dates and allocation limits.

## Responsibilities

Prepare client projects with scope and dates, then commit employee capacity within employment, project and concurrent-allocation constraints. Supplies the selected client and employee, project period, responsibility and assignment percentage. Cannot override capacity rules.

## Critical Success Factors

Today is the UTC calendar date. A project has support on a date if at least one related ProjectAssignment has allocationPercent greater than zero and its inclusive startDate/endDate cover that date. Count each project once. This measures the presence of a commitment, not staffing sufficiency: the model has no quantified demand. Do not create unnecessary assignments solely to improve a metric; confirm the delivery need and available capacity first.

| Factor | Measure | Target / trouble | Action |
|---|---|---|---|
| Support current delivery | Share of Project records running today (inclusive startDate/endDate) with support today. | 100%; below target is Missed. | Inspect the uncovered project and [Assign employee to project](../capabilities/project-assignments/use-cases/assign-employee-to-project.md) when appropriate. |
| Prepare imminent starts | Share of projects starting 1-7 calendar days from today with support on their startDate. | 100%; below target is At risk. | Plan a valid first-day commitment using [Assign employee to project](../capabilities/project-assignments/use-cases/assign-employee-to-project.md). |
| Plan the next delivery wave | Share of projects starting 8-30 calendar days from today with support on their startDate. | 100%; below target is At risk. | Review capacity and [Assign employee to project](../capabilities/project-assignments/use-cases/assign-employee-to-project.md). |

At 100%, status is On target; an empty horizon shows No applicable records. Ended projects and starts beyond 30 days are excluded. Horizons and targets are prototype defaults pending business confirmation.

## Related Capabilities

- [Project assignments](../capabilities/project-assignments/overview.md)

## Permissions / Constraints

Acts through the use cases below. Business responsibility does not imply unrestricted personnel-data access.

## Related Use Cases

- [Prepare client project](../capabilities/project-assignments/use-cases/prepare-client-project.md)
- [Assign employee to project](../capabilities/project-assignments/use-cases/assign-employee-to-project.md)


## Ad-hoc case work

May [coordinate case work](../capabilities/ad-hoc-work/use-cases/coordinate-case-work.md): create and edit shared cases; link existing records; add, view, edit, reclassify, assign and complete tasks; read Employees and ClientContacts for assignment; add comments. Shared case access does not grant access to the original related business records.
