---
type: target
id: run-app
title: Run the application
---

# Run the application

What it takes to show that generated code works: it builds, the **full** test suite still passes, and the application still runs. "The code I generated builds and the application still works" is an evidenced output, never a claim. It runs the scripts the [server](server.md) and [testing](testing.md) Targets author; running is not authoring. It is not [deployment](deployment.md), which authors remote deployment but never runs it here.

## Applies when

- the work produces or changes runnable code.

It needs the environment proven first ([dev setup](dev-setup.md)): configuration resolved, database reached, the application starting.

## Governs

The build and regression run, and their logs.

## Outputs

| Output | Where | When |
|---|---|---|
| `build.log` | `evidence/tests/logs/` | always |
| `test.log` | `evidence/tests/logs/` | always |

`mde verify` runs `mde:build` and `mde:test` and writes both, with the [Evidence Package](../../metamodel/evidence/evidence-package.md).

## Rules

- Build the generated code (`mde:build`), then run the **whole** test suite (`mde:test`), not just the work's new tests. Running everything is what proves the change broke nothing elsewhere.
- Both logs are real captured output ([testing](testing.md#captured-output)): missing means it did not run, non-zero means it failed.

## Checks

- Is `build.log` present, showing `mde:build` exit 0?
- Is `test.log` present, showing the whole `mde:test` suite ran and exited 0, not a subset and not a stale run?
