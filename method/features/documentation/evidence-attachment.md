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

## Applicability

Applies to documentation and evidence relevant to the requested scope. Durable application meaning belongs in Specs; execution findings and evidence belong in Work or configured reports.

## Impact on documentation

Evidence is attached to the relevant work. It distinguishes build, unit test,
API/integration test, and E2E/test-browser evidence (the captured artifacts from the Testing
capabilities live under the work's `evidence/`).

## Checks

- Is evidence attached to the relevant work, distinguishing build / unit / API-integration /
  E2E evidence?
  · evidence: work `evidence/` + the Evidence Package (`evidence/README.md`)
  · when: static
