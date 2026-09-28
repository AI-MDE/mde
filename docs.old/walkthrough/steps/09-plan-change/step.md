---
id: 09-plan-change
title: Plan Change Plan 003 Revisited
phase: Discovery
---

# Plan Change Plan 003 Revisited

## Objective

Revise an unreleased plan safely and execute the change.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Plan Change
- Rollback Safety
- Business Rule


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

## Step 4 â€” Plan Change (plan 003 revisited)

Exercises: plan.change boundary (Specs NOT touched), execute state reset, archived versions, fresh log, ui-catalog updates on page changes, manifest auto-refresh after change.

### Steps

1. With plan 003 still active (or `make plan 003 active / inspect plan 003`):
   ```
   mde change "add validation: employees in 'Resigned' or 'Terminated' status cannot be assigned to new projects"
   ```
2. Inspect what plan.change did to the plan folder.
3. Run `mde go` again.
4. Inspect the manifest history and ui-catalog.

### Expected

- `plans/003-.../tasks.<timestamp>.md`, `evidence.<timestamp>.md`, `output.manifest.<timestamp>.log` archives created (history-preserving).
- Fresh `tasks.md` / `evidence.md` / `output.manifest` for the new scope.
- `scope.md` updated with the new business rule under Intent / Business Rules.
- **No Specs writes happened during plan.change** (per WF-PLAN-080). Specs updates happen on next execute only.
- ui-catalog NOT touched yet (no page Specs changed in `plan change`, only the scope).
- After `mde go` again: `manifest/index.json` shows the affected artifacts updated; `output.manifest` has new entries; auto-refresh happened (plan log records it).

### Verify

- Workbench Traceability tab on the affected business-rule Specs file shows the new contributor (#003 added a new history entry).
- Manifest by-Specs.json for the rule now has implementors if `mde go` generated code/tests for it.
- ui-catalog rows for any updated pages reflect the new Status (`updated` if pages changed; unchanged otherwise).

---

## Workbench Evidence

![Workbench evidence â€” wb 5-after approve.png](../../assets/wb 5-after approve.png)

## Step Artifacts

=== "Plan Artifacts"

No plan artifacts are shown for this step.

=== "Files Changed"

No file changes are shown for this step.

