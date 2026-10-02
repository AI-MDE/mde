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

## Features

Compiled from the Features that impact this Target (`impacts: [run-app]`). Apply each one's *Impact on run-app* section and its Checks to the outputs in scope.

- [Build and regression run (run-app)](../../features/run-app/build-and-regression.md): When a work generates runnable code, the app must actually **build** and its **full** test suite must still **pass** — proving the change compiles and did not break the rest of the app.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
