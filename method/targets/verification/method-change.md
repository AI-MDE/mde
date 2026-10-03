---
type: verification-view
title: Verification — method-change
---

# Verification — method-change — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the method-change target: these check blocks live
     HERE and nowhere else. targets/method-change.md holds the
     generation behavior; targets/audit/method-change.md holds the audit concerns. -->

### Commands stay target/feature-agnostic  `[feature: commands-stay-target-agnostic]`

- Is every changed command free of Target-, concept-, or artifact-specific logic?

### Incoming file handling  `[feature: incoming-file-pipeline]`

- Does each incoming file have a recorded source, assessment, disposition, and trace to its results?

### Method change checks across Features  `[feature: method-change-checks]`

- Do all references resolve, and were the indexes and documentation updated with the definitions?

### Method internal consistency  `[feature: method-internal-consistency]`

- Does every type definition stay shape only (the contract test passes), and does each rule live in exactly one layer?

- Were the Method's version and changelog (and the tools', if changed) incremented for this change?

### Method and documentation consistency  `[feature: reference-doc-reconciliation]`

- Was the documentation explaining each changed definition updated with it?

### Semantic references  `[feature: semantic-references]`

- Do all references resolve to their owning documents?
