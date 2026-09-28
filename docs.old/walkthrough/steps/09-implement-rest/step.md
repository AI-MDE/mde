


## Objective

Implement the Employee Records capability and inspect generated outputs.

## Background

So far, we introduced Business Requirements and Design decision, but have not generated any parts of the target app.

This this plan is the first implementation slice after business analysis and application design.

## User Input / AI Command

```input
mde start "implement employee records capability"
```

## Feedback

The tabs below show various feedback that you can view.

=== "Docs"

$show path docs

=== "Plan Artifacts"

$show path plans/004-build-the-rest-of-the-app

=== "Files Changed"

$show diff "go: implement employee records capability" "method modified after brought over"

---

# Recorded Walkthrough Content

## Step 3 â€” Implementation (plan 003)

Exercises: mde go manifest-based artifact derivation, auto-refresh of consolidated manifest after execute, every artifact's `source.refs` correctly populated, intent_ref attribution for the (single) intent, contributor tracking on shared files.

### Steps

```text
mde start "implement employee records capability"

```

### AI Response

```text
Plan 003 â€” implement-employee-records-capability    (draft, phase: start)

    Intent 1. Implement Employee Records capability end-to-end
      Scope: DB migrations (employees, skills, employee_skills), Express API
             (7 employee endpoints + 1 skill endpoint), React UI (Directory,
             Profile, Form), shared infrastructure (scaffolding, DB pool,
             middleware, role context, error handler), seed data, API tests
      Captured: scope.md (intent + scope + requirements + business rules)

    Open questions: 3
      Q1. Include dashboard or defer?
      Q2. Seed data strategy (fixed vs random)?
      Q3. Show placeholder Assignments/Reviews tabs on Profile?

    Next: answer questions, then mde go

  This is the first implementation plan â€” it establishes the full project structure and shared infrastructure alongside
  the Employee Records capability. The 3 questions above need your input before we lock scope.

âœ» Brewed for 1m 26s
```
User:
```text
> 1. Include dashboard, 2. Seed data, realistic values at least 50 records per table, 3. Yes
```
```
2. Confirm the AI's proposed task list during chat. AI should derive: db migrations, server code, web pages (from existing page Specs), API tests, UI tests, docs.
3. Run `mde go`.
4. When execute completes, inspect the manifest.
5. Run `mde review app`.

### Expected

- mde go auto-runs `build-app-manifest.mjs` as the final step. The plan log records the rebuild and the new visible/defect/deferral counts.
- `plans/003-.../output.manifest` has one row per artifact, all in the new shape (`artifact / implementor / source / rules`), with `status` reaching `finalized` (or `created`/`updated`/`already-exists` with `verified: true`).
- Every source artifact's `source.refs` contains at least one Specs path (the Design Specs it derives from). No fabricated refs.
- `manifest/index.json` aggregates plan 001 + 002 + 003. Header row counts match the union.
- `manifest/by-Specs.json` shows that pages now have implementors (`src:N tests:M`), and the capability they implement has a derived chain visible.

### Verify

- Workbench Dashboard Product view now shows the implementation status flipping for the implemented capability:
  - **Built** (âœ“) for the implemented capability + related entities + use cases
  - Other capabilities still **Orphan** (â€”) â€” defined but not implemented
- Click a source file in the tree (e.g. `src/server/employees/employeeService.ts`) â†’ Spec/Traceability tabs visible. Click Traceability â†’ forward trace shows `Derives from: specs/application/data-model/employee.md, specs/business/capabilities/employee-info.md` + the implementor plan + history.
- `mde review app`:
  - Status: `PASSED WITH WARNINGS` (capability we built is verified; others are orphan).
  - Findings table headlines:
    - `build` area: empty if `mde go` was clean.
    - `backlog`: the 3 unimplemented capabilities + their rules + workflows. Concrete actionable rows.
    - `gap`: any drift between manifest entries and disk.

---

## Workbench Evidence

![Workbench evidence â€” wb 6 after execute.png](../../assets/wb 6 after execute.png)

