# MDE Workflow Diagram

The flow of work from a Goal to an application, and the rules the diagram is meant to communicate. The concepts themselves are in [Operating concepts](operating-concepts.md).

## Diagram

```mermaid
flowchart LR
    G([Set Goal<br/>and Strategy])

    subgraph CONTINUUM["Increasing specification / implementation detail"]
      direction LR
      R["Requirements"] --> A["Architecture"] --> D["Design"] --> S["App skeleton"] --> B["Backend"] --> F["Frontend"] --> T["Testing"] --> Dc["Docs"] --> Rl["Release"]
    end

    G --> R
    Rl --> C([Check Goal])

    L["Inside every stage, per Target:<br/>generate → verify → fix"]
    L -.-> CONTINUUM

    P["Prototype: the runtime runs the Specs<br/>against sample data"]
    D -.-> P

    RV["Review, at any time"]
    RV -.-> CONTINUUM

    V["Verify the whole and audit:<br/>when the Strategy says"]
    V -.-> CONTINUUM
```

> The main workflow is a **continuum**, not a set of isolated dialogs. Each stage makes the application knowledge or the implementation more complete; the work takes only the stages the Goal needs, and may revisit earlier ones.

## Meaning

### Set Goal and Strategy

Work begins with a Goal, the result the user wants, and a Strategy: Prototype, Guided, or Controlled. Once the architecture is settled, the Goal records the Targets it is held to (`work/targets.json`).

### The stages

```text
Requirements → Architecture → Design → App skeleton → Backend → Frontend → Testing → Docs → Release
```

These describe increasing maturity and detail. One Goal goes from Requirements to Release; another starts at Design for an architecture change; a third touches only the Frontend. A large Goal is built in **slices** (a capability, a few use cases), each going through the stages it needs; `work/targets.json` keeps a record per Target and slice.

### Inside every stage: generate, verify, fix

Each Target's output is produced in a loop: the AI generates it, verifies that Target (`mde verify --current`), fixes what failed, and verifies again. When the same failure remains after a fix, it stops and records a Finding for the user. A Target's work is marked started as it begins, and completed only when it passes.

### Proceed

`mde proceed` is the user's go-ahead: it continues the current stage, or approves it and moves to the next. It is the direction of travel, not a stage.

### Prototype

A prototype is available as soon as there is sample data: the MDE runtime runs the entity Specs as written, in the Workbench, with each use case's walkthrough. Under the Prototype Strategy it is the Goal itself; under the others it is a way to see the model before building it.

### Verify the whole, and audit

Beyond the loop, `mde verify` measures every Target and writes the Evidence, grading the completed Targets; a second agent audits what no script can judge (`mde audit`). When this runs is the Strategy's: when the user asks and before a release (Prototype, Guided), or at the end of every stage (Controlled).

### Review

The user may review at any time, in the Workbench: annotate, suggest edits, or step through a set of Specs. Review is cross-cutting, never the last stage.

### Check Goal

The final decision: does the work now satisfy the Goal? The AI says whether it looks achieved and what shows it; the user decides, and sets the next Goal. It is distinct from Review, which examines work at any time.

## Diagram design instructions

When rendering this diagram visually:

1. Draw the stages as a left-to-right **continuous staircase**: Requirements → Architecture → Design → App skeleton → Backend → Frontend → Testing → Docs → Release, ending at **Check Goal**.
2. Do not draw them as unrelated dialog boxes; convey that detail increases as the staircase rises.
3. Show **Set Goal and Strategy** as the start, feeding into Requirements.
4. Show the **generate → verify → fix** loop as a small cycle on every step, not as a stage of its own.
5. Show **Proceed** as the overall forward direction, not as a stage.
6. Show **Prototype** as an optional branch from the point there is sample data; it must not interrupt the staircase.
7. Show **Review, at any time** and **Verify the whole and audit, when the Strategy says** as cross-cutting dashed brackets spanning the staircase.
8. Keep it simple enough to explain the operating model at a glance.

## Conceptual summary

```text
            Review — at any time · Verify the whole and audit — when the Strategy says
        ──────────────────────────────────────────────────────────────────────────────

Set Goal and Strategy
   │
   ▼
Requirements → Architecture → Design → Skeleton → Backend → Frontend → Testing → Docs → Release → Check Goal
     ↻              ↻            ↻         ↻          ↻          ↻          ↻        ↻
           each ↻ = per Target: generate → verify → fix
                                 │
                                 └── Prototype: the runtime runs the Specs against sample data

        increasing specification / implementation detail ───────────────────────────────→
```
