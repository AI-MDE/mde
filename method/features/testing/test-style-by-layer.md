---
type: feature
id: test-style-by-layer
title: Test style by layer
origin: mde
impacts:
  - testing
default: n/a
---

# Test style by layer

## Purpose

Use suitable test techniques for each obligation while keeping behavioral scenarios understandable.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

Use the selected unit runner for isolated internal behavior. Use executable behavioral scenarios for use cases, business rules and acceptance according to Strategy. Use integration tests for actual boundaries and UI tests for interactions that need browser evidence. Reuse scenario data/obligations across layers and avoid duplicating the same proof without purpose.

## Checks

- Do techniques match what each check must prove?
- Are behavioral scenarios readable and executable?
- Are selected runners and evidence compatible with Strategy and Architecture?
