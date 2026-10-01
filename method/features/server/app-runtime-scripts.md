---
type: feature
id: app-runtime-scripts
title: Runtime automation integration
origin: mde
impacts:
  - server
default: n/a
---

# Runtime automation integration

## Purpose

Provide automation adapters compatible with the application tooling and selected MDE/Workbench integration.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

Use the discoverable operations map as the source for command realization. If an integration requires named scripts or health contracts, inspect its actual requirements and record the adopted adapter. Do not promise a script or API exists merely because this Feature is selected.

## Checks

- Do configured integration commands invoke the actual operations?
- Do launch, health and stop actions agree with the integration’s implemented contract?
- Are unsupported operations visible rather than represented by success no-ops?
