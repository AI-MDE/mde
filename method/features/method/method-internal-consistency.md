---
type: feature
id: method-internal-consistency
title: Method internal consistency
origin: mde
impacts:
  - method-change
default: n/a
---

# Method internal consistency

## Purpose

Keep Method concepts, Strategies, Features, Targets, and references consistent after changes.

## Applicability

Applies to maintenance of the Method itself. This is engineering guidance, not an application behavior requirement or an independently imposed gate.

## Impact on method-change

Inspect affected references and feature impacts, output ownership, applicability, and verification expectations. Update indexes and verification views together with their owning definitions. Commands express intent; Strategy owns behavioral gates.

## Checks

Check references resolve, all impact names identify a Target, derived views match feature checks, and no second workflow authority is introduced.
