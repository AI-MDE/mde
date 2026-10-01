---
type: feature
id: semantic-references
title: Semantic references
origin: mde
impacts:
  - method-change
default: on
---

# Semantic references

## Purpose

Connect knowledge and realization through resolvable references to actual owning concepts.

## Applicability

Applies to maintenance of the Method itself. This is engineering guidance, not an application behavior requirement or an independently imposed gate.

## Impact on method-change

Use the applicable OKF/Meta-model reference conventions and semantic names/paths. Keep relationship meaning and distinct roles visible. Tools must resolve references through the initiative/model context, report unknown or ambiguous references and avoid imposing a legacy manifest type vocabulary. Referencing a concept does not imply implementation or acceptance.

## Checks

- Do references resolve to the correct owning concepts?
- Are missing or ambiguous references visible?
- Do tools use the current model vocabulary and preserve relationship labels?
