---
id: 13-acceptance-criteria
title: Acceptance Criteria
phase: Verification
---

# Acceptance Criteria

## Objective

Define acceptance criteria for the walkthrough round.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Acceptance Criteria
- Verification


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

## Acceptance Criteria for the Round

The round is acceptable if every Expected outcome above is observed and every Failure Mode is refused. Specific must-haves:

- Plans 001 â†’ 005 each follow Start â†’ Approve â†’ [Prototype if used] â†’ Execute with commit per phase.
- No Specs writes happen during plan.start / plan.change / mde go (only mde go).
- `manifest/index.json` is current after every `mde go` / `mde change` (no stale view).
- `manifest/by-Specs.json` accurately reports orphans (no false negatives or positives).
- Workbench Dashboard reflects the same picture as by-Specs.json (counts match).
- `mde review app` Findings table leads with project-wide build / backlog / gap rows.
- ui-catalog has a row for every page Specs file (no missing entries, no duplicates).
- No fabricated content in Specs or manifest.

---

## Step Artifacts

=== "Plan Artifacts"

No plan artifacts are shown for this step.

=== "Files Changed"

No file changes are shown for this step.

