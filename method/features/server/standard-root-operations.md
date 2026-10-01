---
type: feature
id: standard-root-operations
title: Discoverable application operations
origin: mde
impacts:
  - server
  - application-design
default: n/a
---

# Discoverable application operations

## Purpose

Let users and automation invoke relevant build, execution and verification functions through a documented operations map.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## Impact on server

Provide the operations that apply: install/setup, start/stop, build, test, health and—where relevant—migrate, seed and schema inspection. Use actual stack tooling, not placeholder no-ops. Map exact commands in Technology Specs and respect destructive-operation authorization.

## Impact on application-design

Resolve commands and their effects in the application’s Technology/operational design. Avoid prescribing Node script names for other stacks; integration-required names are recorded only when that integration is selected.

## Checks

- Are applicable operations documented and reachable from the project entry point?
- Do commands perform their stated function and report failure truthfully?
- Are destructive resets distinct from ordinary startup and scoped safely?
