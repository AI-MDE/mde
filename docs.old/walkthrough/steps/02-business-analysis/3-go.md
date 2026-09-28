
## Objective

To complete this plan

## Background

Plan remains in draft (discovery mode) until instructed by a command
- `mde evaluate`
- and `mde go`

## Evaluate

### User Input / AI Command

```input
mde evaluate
```
### Feedback
```text
mde evaluate ✓ — plan 001-hr-management-ba → evaluated
Read-only with respect to durable artifacts — only plan-local files were written (and committed, autoCommit: on).

Target set (final): TARGET-BUSINESS-REQUIREMENTS only. Testing & Documentation targets are not auto-included because this isn't an implementation plan — the BA-only boundary is scope Non-goal 1.12, recorded explicitly. The CRUD/prototype/diagram coverage guards don't fire (gated on design/build work).

Impact (impact.md) — 37 business-Specs artifacts, all Specs-update / user-owned:

Group	Count	Items
Overview + trail	2	business-overview, business discussion
Roles (shared)	5	HR Admin, People Manager, Employee, Resourcing Manager, Executive
Entities (shared)	6	Employee, Client, Project, Assignment, Performance Review, Performance Goal
Employee Records	8	overview, workflow, 3 use cases, 2 rules, access-policy
Performance Management	8	overview, workflow, 3 use cases, 2 rules, access-policy
Project Assignment	8	overview, workflow, 3 use cases, 2 rules, access-policy
Cross-capability rule	1	active-employment-precondition
Acceptance (acceptance.md) — AC1–AC10, derived from the BA target's Requirements-quality + access-policy checks (presence, specificity, layout, traceability). Test Plan section: excluded with reason (no code/tests — Non-goal 1.12).

Pending manifest (output.manifest) — 37 entries, all status: planned.

Fingerprint stamped: plan-inputs a4efc0f / method ba829f8 — so go can detect staleness if either changes.

Flags: verification-debt: none · pending-actions: open (D3–D6 + Deferred 1.10/1.11 — informational, doesn't block).
```
## Go (execute)

### User Input / AI Command

```input
mde go
```

### Feedback
The above command writes artifacts to the Specs model, so it is worthwhile to **review** the output produced before continuing any further

The tabs below show various feedback that you can view

=== "AI Response"

```text
â— Plan 001 executed and committed (9e99222).

  Plan 001 â€” business-analysis-for-an-hr-management-system   (executed)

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

    Verification: PASS â€” evidence (10/10), manifest (27 visible, 0 defects, 0 deferrals)
    Open questions: 5 (deferred â€” captured as markers in entity/workflow/rule files)
    Next: mde go verification

```


=== "Business Analysis"
MDE generates very rich Business Analysis documents:

$show path specs/business


=== "workbench"

Let us see the impact of our first plan:

Our Business Specs is now populated from our requirements

![Workbench](../../assets/wb%20-001%20executed.png)

Now we are ready for design

=== "Dashboard"

```text
Dashboard
Capabilities
[3]
0 built Â· 3 specified Â· 0 orphan
Name	src	tests	db	docs	derived
â—	employee-records	â€”	â€”	â€”	â€”	4
â—	performance-management	â€”	â€”	â€”	â€”	4
â—	project-assignment	â€”	â€”	â€”	â€”	4
Entities
[5]
0 built Â· 5 specified Â· 0 orphan
Name	src	tests	db	docs	derived
â—	assignment	â€”	â€”	â€”	â€”	4
â—	employee	â€”	â€”	â€”	â€”	4
â—	performance-review	â€”	â€”	â€”	â€”	3
â—	project-contract	â€”	â€”	â€”	â€”	3
â—	skill	â€”	â€”	â€”	â€”	1
Business Rules
[5]
0 built Â· 0 specified Â· 5 orphan
Name	src	tests	db	docs	derived
â€”	allocation-cap	â€”	â€”	â€”	â€”	â€”
â€”	assignment-eligibility	â€”	â€”	â€”	â€”	â€”
â€”	hr-admin-only-records	â€”	â€”	â€”	â€”	â€”
â€”	manager-reviews-directs	â€”	â€”	â€”	â€”	â€”
â€”	review-cycle	â€”	â€”	â€”	â€”	â€”
Use Cases
[7]
0 built Â· 7 specified Â· 0 orphan
Name	src	tests	db	docs	derived
â—	approve-assignment	â€”	â€”	â€”	â€”	1
â—	conduct-performance-review	â€”	â€”	â€”	â€”	2
â—	manage-contracts	â€”	â€”	â€”	â€”	2
â—	manage-employee-records	â€”	â€”	â€”	â€”	2
â—	request-assignment	â€”	â€”	â€”	â€”	1
â—	view-assignment-history	â€”	â€”	â€”	â€”	1
â—	view-update-profile	â€”	â€”	â€”	â€”	1
Workflows
[3]
0 built Â· 0 specified Â· 3 orphan
Name	src	tests	db	docs	derived
â€”	employee-lifecycle	â€”	â€”	â€”	â€”	â€”
â€”	performance-review-cycle	â€”	â€”	â€”	â€”	â€”
â€”	project-assignment	â€”	â€”	â€”	â€”	â€”
```


=== "Plan Artifacts"

$show path plans/001-hr-management-ba


