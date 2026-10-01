---
type: feature
id: reference-doc-reconciliation
title: Method and documentation consistency
origin: mde
impacts:
  - method-change
default: n/a
---

# Method and documentation consistency

## Purpose

Keep Method definitions and explanatory documentation consistent without introducing a second behavioral authority.

## Applicability

Applies to maintenance of the Method itself. This is engineering guidance, not an application behavior requirement or an independently imposed gate.

## Impact on method-change

Inspect affected definitions, indexes and documentation. The selected Strategy governs behavior; Meta-model owns concept meaning. Update superseded explanations with the change. Documentation must not silently add controls or claim an unimplemented capability.

## Checks

- Do changed definitions and explanations agree?
- Do references resolve to existing owning documents?
- Are capabilities described according to their actual implementation status?
