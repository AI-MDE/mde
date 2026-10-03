---
type: verification-view
title: Verification — evidence
---

# Verification — evidence — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the evidence target: these check blocks live
     HERE and nowhere else. targets/app\evidence.md holds the
     generation behavior; targets/audit/evidence.md holds the audit concerns. -->

### Implementation coverage matrix  `[feature: code-coverage-matrix]`

- Is code coverage instrumented for real, with the instrumented runs named, the matrix rows from the Specs, and exclusions listed?

### Architecture review  `[feature: evidence-architecture-review]`

- Does the architecture review show unchecked decisions as unchecked, with each violation also a Finding?

### Evidence attachment  `[feature: evidence-attachment]`

- If the Strategy requires Evidence, does `evidence/README.md` identify the Goal and assessed revision, with every selected check's status explicit and no failed, missing, or unexecuted check shown as passed?
- Does `evidence/` hold only the page and the details it links to?

### Test coverage  `[feature: evidence-test-coverage]`

- Does test coverage list every requirement in scope, with uncovered ones visible and covered ones backed by a passing scenario?

### Use-case execution evidence and report  `[feature: use-case-execution-report]`

- Do reports come from the current run, with failures and not-executed scenarios visible?
- Does every test report show not-run and skipped scenarios as such, and does every scenario name the spec ids it proves?
