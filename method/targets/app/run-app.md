---
type: target
id: TARGET-RUN-APP
title: run-app
applies_when:
  - a work produces runnable code (source, migrations, config, or tests) that must build and pass its tests before it is accepted
requires:
  - dev-setup
inputs:
  - tech-stack
  - derived: from dev-setup — a proven-runnable environment (env resolved, database reached, app starts)
---

# run-app

## Purpose

Named **run-app**, not "build": it does more than compile — it *runs the app* end to
end and proves it works. When a work produces runnable code, this target builds it,
runs the **full** test suite (regression — the whole app, not just the work's new
tests), and confirms it still runs — each step captured as a real log. Its reason to
exist is that "the code I generated actually builds and the app still works" becomes a
**required, evidenced output**, never a claim.

It `requires: dev-setup` — so the environment is proven ready (env resolved, database
reached, app starts) **before** run-app builds on it. The AI never has to remember to
load dev-setup: declaring run-app pulls it via the dependency cascade, and the
inclusion gate enforces it. run-app is the anchor an author reaches for — *"I made
code, run it"* — and everything the run needs follows from that one declaration.

Boundary: run-app **runs** the scripts (`mde:build`, `mde:test`) that
`server`/`testing` **authored** — running is not authoring. And it is not
`deployment`, which authors *remote* deploy scripts (Dockerfile, IaC) but never runs
them here.

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [build-and-regression](../../features/run-app/build-and-regression.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

