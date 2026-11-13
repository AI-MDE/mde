---
type: domain
title: HR-Prototype
---

# HR-Prototype

## Purpose

Give HR, managers and project coordinators a shared view of employees, their performance discussions and commitments to client projects.

## Scope / Boundaries

Employee identity, job title and employment dates; narrative performance reviews and development actions; client projects and dated employee assignments with allocation percentages. Use fictional demonstration records. Role dashboards show employee-record completeness, recent performance discussion coverage and dated project assignment coverage, defined by each role Critical Success Factors.

Payroll, recruiting, leave, billing, time entry, contracts, approval workflows and automated matching are outside this slice. Employee business records are distinct from login identities. Detailed access policies and operational safeguards belong to the later design checkpoint.

## Record recognition

Every entity declares a Display label: the attributes people recognize a record by in lists, lookups and related records. This is its business-facing identity, never its technical id. A code or number belongs in a label only when people actually recognize the record by it. If no recognizable attribute exists, add a meaningful name or title to the model rather than using an id. Employees use their full name; clients and projects use their name. Reviews use their review period in employee context; assignments use their responsibility and start date. Employee numbers, client codes and project codes are not part of this model. Names need not be unique; technical ids preserve record identity and relationships.

## Capability Map

- [Employee records](capabilities/employee-records/overview.md)
- [Performance management](capabilities/performance-management/overview.md)
- [Project assignments](capabilities/project-assignments/overview.md)
- [Ad-hoc work](capabilities/ad-hoc-work/overview.md)

## Diagrams

- [Use cases](diagrams/use-cases.md)
- [Conceptual data model](diagrams/erd.md)

## Glossary

[Business terminology](glossary.md)

## Industry patterns

The [Professional Services pattern](https://github.com/AI-MDE/Industry-Patterns/blob/main/industry-patterns/professional-services.md), Simple variant, informed Employee, Client and Project. ProjectAssignment is a scope-driven addition from its Standard variant. PerformanceReview is specific to HR-Prototype. Canonical Worker, Customer, Project and Assignment definitions were consulted. Engagements, tasks, time, expenses, rates, deliverables and finance are omitted. Projects reference clients directly; no contract management or staffing-demand process is implied.


## Ad-hoc follow-up

Shared cases group tasks and links to any number of existing business records, as work items of the [work-items](../../method/optional-features/collaboration/work-items.md) Feature. A task may have an Employee or ClientContact as Responsible, is completed with a completion date, and is discussed through immutable comments. Its type is Task or Follow-up, from a list. Cases do not execute a predefined process or close automatically. The selected demonstration role is recorded as the commenting user; assigning work sends no notification and does not confer login access. Related business data is opened only under its existing role permission.

## Features

- online-help: { "open": "wide" } — the user guide (app/docs/user-guide.md) beside each page, with what the design says of the page for the role reading it.
