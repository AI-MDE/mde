---
id: 11-manifest-trace
title: Manifest and Trace Inspection
phase: Verification
---

# Manifest and Trace Inspection

## Objective

Inspect manifest and traceability after multiple plans.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Manifest
- Traceability
- Workbench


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

## Step 6 â€” Manifest + Trace Inspection

Exercises: HTML viewer for by-Specs, workbench traceability for Specs files, workbench traceability for source files.

### Steps

1. Open `manifest/by-Specs-trace.html` in a browser (file:// works).
2. Browse the Specs list. Toggle the layer filter (business / design). Toggle the orphan filter.
3. Click a Specs file â†’ detail shows created_by + implemented_by (grouped) + history table.
4. In the workbench: open any Specs file â†’ Traceability tab. Open any source file â†’ Traceability tab.

### Expected

- Standalone HTML viewer renders. 32+ Specs files indexed (or however many exist at this point).
- Orphan filter highlights the unbuilt backlog (capabilities/rules/workflows with `counts.implementors == 0`).
- Layer filter narrows to `business` (specs/business/*) or `design` (specs/application/*).
- Workbench Traceability tab for a Specs file shows reverse trace (what implements it).
- Workbench Traceability tab for a source file shows forward trace (what Specs it derives from + implementor + rules + history).

### Verify

- `created_by` shows the right plan + intent_ref.
- `implemented_by` is grouped by category (Specs / docs / src / tests / db / other).
- The History panel shows chronological entries for the Specs file, oldest first, with timestamps.
- Implementor rows in the workbench show `created_by â†’ last_by` arrows when they differ (e.g., a file plan 002 wrote and plan 003 verified as `already-exists`).

---

## Workbench Evidence

![Workbench evidence â€” wb 7.png](../../assets/wb 7.png)

## Step Artifacts

=== "Plan Artifacts"

No plan artifacts are shown for this step.

=== "Files Changed"

No file changes are shown for this step.

