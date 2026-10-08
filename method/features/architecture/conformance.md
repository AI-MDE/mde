---
type: feature
kind: build
id: architecture-conformance
title: Conformance
origin: mde
impacts:
  - architecture
---

# Conformance

## Purpose

The "Conformance" rules of the architecture Target that no other Feature supplies.

## Impact on architecture

The code follows the resolved architecture: its layers, dependency direction, boundaries, and cross-cutting mechanisms. A deviation is either fixed or recorded as an explicit exception in the Specs.

## Audit

- Does the code conform to the layers, dependency direction, and boundaries, with every deviation recorded as an exception?
