---
type: feature
id: stale-doc-detection
title: Stale-doc detection
origin: mde
impacts:
  - documentation
default: n/a
---

# Stale-doc detection

## Purpose

Stale screenshots/docs are **flagged**, not silently kept — outdated documentation is surfaced
rather than left to mislead.

## Applicability

Applies to documentation and evidence relevant to the requested scope. Durable application meaning belongs in Specs; execution findings and evidence belong in Work or configured reports.

## Impact on documentation

Guides describe the application as built, matching its actual pages, commands, and configuration, not the intended design. Update the documentation in the same step as the change it describes, and only what the change affects: the user guide sections of the use cases it changed (and their screenshots), the operations guide when configuration or deployment changed, the API documentation when a contract changed, and the diagrams under `docs/diagrams/` when architecture, entities, flows, or navigation changed. A guide or screenshot that no longer matches is a Finding, never left as if current.

## Checks

- Did each change update the documentation it affected, and does each guide match the application as built? Are stale screenshots or docs recorded as Findings rather than kept as if current?
  · evidence: doc and diagram updates against the change; open Findings
  · when: static
