---
type: feature
id: evidence-attachment
title: Evidence attachment
origin: mde
impacts:
  - documentation
default: n/a
---

# Evidence attachment

## Purpose

Verification evidence is attached to the relevant work, with the kinds of evidence
distinguished — so a reviewer can find proof, not just claims.

## Impact on documentation

Evidence is attached to the relevant work. It distinguishes build, unit test,
API/integration test, and E2E/test-browser evidence (the captured artifacts from the Testing
capabilities live under the work's `evidence/`).

## Checks

- Is evidence attached to the relevant work, distinguishing build / unit / API-integration /
  E2E evidence?
  · evidence: work `evidence/` + `work/current/verification.md`
  · when: static
