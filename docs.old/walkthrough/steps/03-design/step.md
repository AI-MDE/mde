
## Objective

Select the implementation stack and design direction.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Technology Selection
- Application Design
- Stack
- Decision


## User Input / Command

```input
> mde start "Application design for the HR system" --stack node-express-react-postgres
```

## AI / MDE Response
=== "Diff" 
$show diff 001-done 002-started

See the recorded walkthrough content below.

## Actions Taken

This step demonstrates the actions shown in the recorded walkthrough content.

## Artifact Changes / Outputs

Artifacts and screenshots referenced by this step are shown in the recorded walkthrough content.

## Why This Matters

This step teaches the method by showing the user input, AI/MDE response, and resulting artifacts in context.

---

# Recorded Walkthrough Content

# Select Technology (plan 002)

## Start a plan
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

```

## Clarify

The AI will ask clarifying questions:

```text
● Plan 002 created.

  Plan 002 — application-design-for-the-hr-system            (draft, phase: start)

    Intent 1. Application design for the HR system
      Stack: Node + Express + React + PostgreSQL
      Scope: stack initialization, UI page designs (7 use cases),
             API route designs (3 capabilities), data model (5 entities),
             security design (3 roles), architecture decisions
      Input: Plan 001 Business Specs (27 artifacts)
      Captured: scope.md (intent + scope + stack + requirements)

    Open questions: 5
    Next: mde go

  5 design questions for your review:

  1. Authentication mechanism? — JWT, sessions, or OAuth/OIDC?
  2. UI component library? — Material UI, Ant Design, Chakra UI, or custom?
  3. Manager-employee relationship storage? — Self-referencing FK on Employee or separate table?
  4. Accessibility compliance level? — WCAG 2.1 AA or other?
  5. Dashboard / landing page? — Role-specific dashboard after login, or simple navigation?

  You can answer these now, defer them, or proceed directly to mde go.
```

I would respond:

```text

  1. Authentication mechanism? — None , at this stage
  2. UI component library? — Material UI
  3. Manager-employee relationship storage? — Self-referencing FK on Employee 
  5. Dashboard / landing page? — Role-specific dashboard after login


```
Response:
```text
Captured — spec and questions updated with your decisions:

  ┌──────────────────────────────┬─────────────────────────────────┐
  │           Question           │             Answer              │
  ├──────────────────────────────┼─────────────────────────────────┤
  │ Q1. Authentication           │ None (deferred)                 │
  ├──────────────────────────────┼─────────────────────────────────┤
  │ Q2. UI library               │ Material UI                     │
  ├──────────────────────────────┼─────────────────────────────────┤
  │ Q3. Manager-employee storage │ Self-referencing FK on Employee │
  ├──────────────────────────────┼─────────────────────────────────┤
  │ Q4. Accessibility compliance │ open                            │
  ├──────────────────────────────┼─────────────────────────────────┤
  │ Q5. Dashboard                │ Role-specific after login       │
  └──────────────────────────────┴─────────────────────────────────┘

  The dashboard adds a page design (adaptive by role) and summary API endpoints to the scope. Authentication deferral
  means no login page or auth middleware — role will be simulated for development.

  Ready for mde go when you are, or answer Q4 / add more detail first.

```

## Approve & Execute

```text
> mde go & execute

```

Response:

```text
● Plan 002 approved, executed, and committed (9840116).

  Plan 002 — application-design-for-the-hr-system            (executed)

    17/17 design artifacts produced:
      1  tech-stack (Node + Express + React + MUI + PostgreSQL)
     11  UI pages: dashboard, employee-profile, employee-directory, employee-form,
                   performance-reviews, performance-review-form, contracts,
                   contract-form, assignments, assignment-request, assignment-approval
      1  layout: main-layout (app shell with side nav)
      1  security: authorization (3-role permission matrix, dev role-switcher)
      1  api-overview (20+ endpoints across 3 capabilities)
      1  data-model (7 tables: employees, skills, employee_skills, performance_reviews,
                     project_contracts, contract_skills, assignments)
      1  ui-catalog updated (14 routes, 1 layout)

    Decisions: no auth (deferred), MUI, self-ref FK, role dashboard
    Verification: PASS — evidence (10/10), manifest (44 visible, 0 defects)
    Next: mde start "Implementation" or mde release

```

## Inpsect

Viewing in Workbench:

![Workbench](../../assets/002%20erd.png)

![VS Code](../../assets/vs%20-%20001%20questions.png)


```
## Inspect:
   - `plans/001-business-analysis-for-an-hr-management-system/scope.md`
   - `plans/001-.../questions.md`
   - `specs/business/business-overview.md`
   - `specs/business/capabilities/`
   - Workbench Dashboard.

### Expected

- Plan folder uses next plan_key (001, since `plans/` was empty) and a kebab slug derived from the start text.
- `scope.md` has the intent captured. If you described multiple discrete topics (e.g. capabilities + business rules + integration), they appear as `Intent 1`, `Intent 2`, ... — otherwise single-intent.
- Each AI save during chat was preceded by a one-line acknowledgment ("captured — ... at ...").
- No numbered IDs inside scope.md sections (`R1`, `BR-001`, `item-3` should NOT appear).
- `specs/business/business-overview.md` shows captured Summary / Domain / Mission content.
- `specs/business/capabilities/employee-info.md` and others exist with intent text.
- **No Specs writes happened before `mde go`** — every Specs file's `originated_from` (or manifest entry) references plan 001 with status that reflects go, not random pre-approval writes.
- After `mde go`, the plan log shows the build/verification event and reconciliation commit.
- Imported reference file lives at `plans/001-.../imports/<filename>`, not as `input.md` at the plan root.

### Verify

- Workbench Dashboard now shows the Product Dashboard with the 5 categories:
  - Capabilities [4] — likely 4 orphans (no implementations yet)
  - Entities [0] — no data-model files yet (deferred to a later plan)
  - Business Rules [N] — captured rules show as orphan
  - Use Cases [M] — if any captured
  - Workflows [K] — if any captured
- Click a Specs file in the tree → file opens in center. Spec/Traceability tabs visible. Spec shows the file content. Traceability tab shows "Created by: plan 001" and empty "Implemented by" (no code yet).
- `manifest/index.json` exists with entries for the Specs artifacts. Each entry has the new shape: `artifact / implementor / source / rules`.
- `manifest/by-Specs.json` exists; the Specs files show `counts.implementors = 0` (orphan — nothing implements them yet).
- `mde review app` (project-wide): produces a digest-first report. Findings table includes `backlog` rows for every orphan Specs artifact. Status: `PASSED WITH WARNINGS` (no `build` failures, but many backlog items).

---

## Workbench Evidence

![Workbench evidence — wb 3.png](../../assets/wb 3.png)

