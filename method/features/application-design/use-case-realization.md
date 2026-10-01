---
type: feature
id: use-case-realization
title: Use-case realization
origin: mde
impacts:
  - application-design
default: n/a
---

# Use-case realization

## Purpose

Resolve logical use-case interactions into concrete mechanisms without changing the required business behavior.

## Applicability

Applies to the scoped application design concerns. Reuse resolved decisions and the current Meta-model; do not require a separate artifact where the owning concept already records the design.

## Impact on application-design

Capture realization in the owning Use Case Design Semantics or referenced Page, API Contract, Data Model and Integration concepts. Resolve operations, inputs/context, transaction and concurrency boundaries, authorization enforcement, error outcomes, interaction bindings and asynchronous/wait handling where relevant. Reuse existing designs and runtime capabilities when supported.

Trace realizations to semantic step names and operation references. Do not require a particular embedded DSL, compiler, manifest collector or a prohibited section name. Keep business policy in Requirements; Design records how the selected architecture realizes it.

## Checks

- Does the design cover the scoped normal, alternate and failure behavior?
- Do operation/API/UI/storage/integration contracts agree?
- Are actor context, rule enforcement, transaction boundaries and waits resolved where relevant?
- Are traces resolvable and unresolved business policy visible?
