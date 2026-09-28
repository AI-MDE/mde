---
id: 04-business-analysis
title: Business Analysis Plan 001
phase: Discovery
---

# Business Analysis Plan 001

## Objective

Capture the HR demo business model through discovery.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Intent
- Scope
- Business Analysis
- Capabilities
- Entities
- Use Cases


## User Input / Command

See the recorded walkthrough content below.

## AI / MDE Response

See the recorded walkthrough content below.

## Actions Taken

This step demonstrates the actions shown in the recorded walkthrough content.

## Artifact Changes / Outputs

Artifacts and screenshots referenced by this step are shown in the recorded walkthrough content.

## Why This Matters

This step teaches the method by showing the user input, AI/MDE response, and resulting artifacts in context.

---

# Recorded Walkthrough Content

# Step 1 — Business Analysis (plan 001)

Exercises: plan.start with auto-naming, Intent N capture, AI-as-MDE-expert intake, no direct Specs writes outside execute, phase commit governance, business-overview population.

## Start a plan

In the agent (with `mde` boot file loaded), type:

```text

   mde start "
   Conduct business analysis for an internal HR management system for a consulting organization. Capture the domain, capabilities, business rules, roles, workflows, entities, and use cases covering employee records, performance management, and assignment of employees to client project."
 

```
## Clarify

The AI will ask clarifying questions:

```text
● Plan 001-business-analysis-for-an-hr-management-system created (draft).

  Created:
  - plans/001-business-analysis-for-an-hr-management-system/scope.md
  - plans/001-business-analysis-for-an-hr-management-system/questions.md — 5 open questions
  - plans/001-business-analysis-for-an-hr-management-system/log.md
  - plans/active-plan.md → 001

  To fill out the scope, I need a few things from you. Let's start with the most important:

  1. What's the business context? Internal corporate HR, an HR SaaS product, a specific industry?
  2. Which HR functions should we cover? e.g. recruitment, onboarding, employee records, leave, payroll, performance,
  offboarding, benefits, training, time & attendance — all of these, or a subset?
  3. Who are the main user roles?

  Feel free to answer all at once or one at a time — I'll capture everything into the scope as we go.

```

I would respond:

```text

This is an interal system for a consulting organization
functions include: employee records, performance, assignment to project contracts
Roles are: Employee,HR-Admin, Manager

```

> mde show

```text
● Plan 001 — business-analysis-for-an-hr-management-system   (draft, phase: start)

    Intent 1. HR Management System Business Analysis
      Scope: employee records, performance management, project contract
             assignment; three roles (Employee, HR-Admin, Manager);
             business rules, capabilities, workflows, entities, use cases
      Captured: scope.md (intent + scope + requirements + business rules)

    Open questions: 5
    Next: mde go
```
Viewing in Workbench:

![Workbench](../../assets/wb%20-%20001%20questions.png)

![VS Code](../../assets/vs%20-%20001%20questions.png)


## Approve

At this stage, we want to proceed to approve the planL
```text
mde go

```
## Execute

Now let us put the plan into action:
```text
mde go

```
Response:
```text
● Plan 001 executed and committed (9e99222).

  Plan 001 — business-analysis-for-an-hr-management-system   (executed)

    27/27 artifacts produced:
      1  business-overview (updated)
      3  capabilities: employee-records, performance-management, project-assignment
      5  entities: employee, performance-review, project-contract, assignment, skill
      3  roles: employee, hr-admin, manager
      3  workflows: employee-lifecycle, performance-review-cycle, project-assignment
      7  use cases: view-update-profile, manage-employee-records, conduct-performance-review,
                    request-assignment, manage-contracts, approve-assignment, view-assignment-history
      5  business rules: allocation-cap, review-cycle, hr-admin-only-records,
                         manager-reviews-directs, assignment-eligibility

    Verification: PASS — evidence (10/10), manifest (27 visible, 0 defects, 0 deferrals)
    Open questions: 5 (deferred — captured as markers in entity/workflow/rule files)
    Next: mde go verification

```

## Inspect:
Let us see the impact of our first plan:

Our Business Specs is now populated from our requirements

![Workbench](../../assets/wb%20-001%20executed.png)

Now we are ready for design

```text
Dashboard
Capabilities
[3]
0 built · 3 specified · 0 orphan
Name	src	tests	db	docs	derived
◐	employee-records	—	—	—	—	4
◐	performance-management	—	—	—	—	4
◐	project-assignment	—	—	—	—	4
Entities
[5]
0 built · 5 specified · 0 orphan
Name	src	tests	db	docs	derived
◐	assignment	—	—	—	—	4
◐	employee	—	—	—	—	4
◐	performance-review	—	—	—	—	3
◐	project-contract	—	—	—	—	3
◐	skill	—	—	—	—	1
Business Rules
[5]
0 built · 0 specified · 5 orphan
Name	src	tests	db	docs	derived
—	allocation-cap	—	—	—	—	—
—	assignment-eligibility	—	—	—	—	—
—	hr-admin-only-records	—	—	—	—	—
—	manager-reviews-directs	—	—	—	—	—
—	review-cycle	—	—	—	—	—
Use Cases
[7]
0 built · 7 specified · 0 orphan
Name	src	tests	db	docs	derived
◐	approve-assignment	—	—	—	—	1
◐	conduct-performance-review	—	—	—	—	2
◐	manage-contracts	—	—	—	—	2
◐	manage-employee-records	—	—	—	—	2
◐	request-assignment	—	—	—	—	1
◐	view-assignment-history	—	—	—	—	1
◐	view-update-profile	—	—	—	—	1
Workflows
[3]
0 built · 0 specified · 3 orphan
Name	src	tests	db	docs	derived
—	employee-lifecycle	—	—	—	—	—
—	performance-review-cycle	—	—	—	—	—
—	project-assignment	—	—	—	—	—

```
