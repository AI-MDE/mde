---
id: 10-new-capability
title: New Capability Plan 004
phase: Execution
---

# New Capability Plan 004

## Objective

Add a separate capability through a new plan.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Capability
- Separate Plan
- Contributor Tracking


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

## Step 5 â€” New Capability via Separate Plan (plan 004)

Exercises: ui-catalog consult before creating new pages (no duplicates), CRUD entry-point derivation from capability + stack, multi-plan contributor tracking.

### Steps

1. `mde start "implement employee skills capability"`.
2. AI should consult ui-catalog. If any of the candidate pages match existing rows (unlikely for a fresh capability), AI proposes update â€” otherwise propose new.
3. AI should propose CRUD entry points (skill-list, skill-detail, skill-edit) derived from the capability + web-ui stack.
4. AI surfaces the design (per UI-DESIGN-015) before capturing fields.
5. Run `mde go`.

### Expected

- ui-catalog gains 3 new rows for the skills pages. AI did not create duplicates of existing rows (no `employee-skills-list` parallel to a hypothetical existing `skills-list`).
- The implemented capability (`employee-skills`) goes from Orphan to Built in the Product Dashboard.
- `manifest/by-Specs.json` shows `counts.implementors > 0` for the capability and its supporting files.

### Verify

- Product Dashboard: only the still-untouched capabilities remain Orphan (e.g., `performance-reviews`, `project-assignments`).
- `mde review app` `backlog` count drops by the new implementations.
- All four plans (001, 002, 003, 004) appear as contributors in shared manifest entries where applicable. `firstContributor` and `lastContributor` correctly reflect history.

---

## Workbench Evidence

![Workbench evidence â€” wb 7.png](../../assets/wb 7.png)

## Step Artifacts

=== "Plan Artifacts"

No plan artifacts are shown for this step.

=== "Files Changed"

No file changes are shown for this step.

