---
type: feature
id: source-trace-header
title: Source traceability
origin: mde
impacts:
  - server
default: n/a
---

# Source traceability

## Purpose

Connect implementation artifacts and important enforcement points to the knowledge they realize.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

Use resolvable specification references in headers, symbols, mappings or another selected trace mechanism. Record the chosen convention in Design. A comment marker can assist discovery but is not proof that behavior works.

## Checks

- Can affected implementation be traced to its owning requirements/design?
- Do traces resolve and remain current after changes?
- Is behavioral evidence used in addition to static trace declarations?
