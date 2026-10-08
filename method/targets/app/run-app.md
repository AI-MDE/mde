---
type: target
id: run-app
title: Run the application
applies_when:
  - the work produces or changes runnable code
stage: skeleton
---

# Run the application

<!-- COMPILED by compile-targets.mjs from features. Skeleton (Purpose +
     applies_when) is authored; the sections below are composed from the
     contributing features, each tagged [feature: <id>]. Do not hand-edit
     the composed sections — edit the feature and recompile. -->

## Purpose

What it takes to show that generated code works: it builds, the **full** test suite still passes, and the application still runs. "The code I generated builds and the application still works" is an evidenced output, never a claim. It runs the scripts the [server](server.md) and [testing](testing.md) Targets author; running is not authoring. It is not [deployment](deployment.md), which authors remote deployment but never runs it here.

It governs: The build and regression run, and their logs.

## Outputs

| Output | Where | When |
|---|---|---|
| `build.log` | `evidence/tests/logs/` | always |
| `test.log` | `evidence/tests/logs/` | always |

`mde verify` runs `mde:build` and `mde:test` and writes both, with the [Evidence Package](../../metamodel/evidence/evidence-package.md).

## Composed behavior

### Build and regression run (run-app)  `[feature: build-and-regression]`

- Build the generated code (`mde:build`), then run the **whole** test suite (`mde:test`), not just the work's new tests. Running everything is what proves the change broke nothing elsewhere.
- Both logs are real captured output ([testing](../../features/testing/captured-command-output.md)): missing means it did not run, non-zero means it failed.

## Verify and Audit

The Checks `mde verify` proves for this target compile to `targets/verification/run-app.md`; what a second agent judges compiles to `targets/audit/`, under each Feature's first Target.
