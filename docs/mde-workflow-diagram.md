# MDE Workflow Diagram

This page records the current workflow diagram and the rules it is intended to communicate.

## Diagram

```mermaid
flowchart LR
    G([Set Goal])

    subgraph CONTINUUM["Increasing specification / implementation detail"]
      direction LR
      R["Requirements"] --> D["Design"] --> F["Frontend"] --> B["Backend"] --> T["Test"] --> V["Verify"] --> C["Check Goal"]
    end

    G --> R

    D -. "Prototype anytime after Design" .-> C

    RV["Formal Review can occur at any time"]
    RV -.-> R
    RV -.-> D
    RV -.-> F
    RV -.-> B
    RV -.-> T
    RV -.-> V
    RV -.-> C
```

> The main workflow is a **continuum**, not a set of isolated dialogs or mandatory gates. As work proceeds from Requirements through Design, Frontend, Backend, Test, and Verify, the application knowledge and implementation become progressively more complete.

## Meaning

### Set Goal

Work begins with a Goal. The Goal states the result the user is trying to achieve and provides the context for the Strategy and subsequent work.

### Main continuum

The primary progression is:

```text
Requirements → Design → Frontend → Backend → Test → Verify → Check Goal
```

These labels describe increasing maturity and detail. They do not imply that the user must complete one rigid phase before touching another. Work may iterate and revisit earlier knowledge.

The visual treatment should therefore use a **continuous stepped shape or staircase**, rather than disconnected boxes. The steps communicate increasing specification and implementation detail.

### Proceed

`Proceed` represents continued movement through the work. It is not a separate stage.

### Prototype

A prototype is an optional action available **any time after enough Design exists**.

```text
Requirements → Design ───────────────────────────────→
                  └── Prototype anytime from here
```

Prototype is not a mandatory stage in the main continuum.

Depending on how far implementation has progressed, a prototype may use:

- design plus generated UI;
- a frontend with simulated backend behavior;
- frontend plus a real backend;
- or the nearly complete application.

The Prototype Strategy and the Prototype action are different concepts:

- **Prototype Strategy** — controls how lightly MDE works toward a Prototype Goal.
- **Prototype action** — lets the user visualize or run the current design after Design exists.

### Formal Review

A formal review may be requested by the user **at any time**.

Review is cross-cutting and must not appear as the final workflow stage. A diagram may show it as a dashed line, bracket, or annotation spanning the workflow.

### Check Goal

`Check Goal` is the final goal-completion decision.

It asks whether the work now satisfies the current Goal. It is distinct from Review:

- **Review** examines selected work or artifacts and may occur at any time.
- **Check Goal** determines whether the current Goal has been achieved.

## Diagram design instructions

When rendering this diagram visually:

1. Use a left-to-right **continuous staircase** for Requirements → Design → Frontend → Backend → Test → Verify → Check Goal.
2. Do not draw these as unrelated dialog boxes.
3. Convey that detail/specification increases as the staircase progresses.
4. Show **Set Goal** as the starting action feeding into Requirements.
5. Show **Proceed** as the overall forward direction, not as a stage.
6. Add a secondary line beginning at **Design**, labeled **Prototype anytime after Design**.
7. The prototype line represents an optional capability; it must not interrupt the main continuum.
8. Show **Formal Review can occur at any time** as a cross-cutting dashed annotation or bracket.
9. Do not make Review the last stage.
10. End the main continuum with **Check Goal**.
11. Keep the visual simple enough to explain the operating model at a glance.

## Conceptual summary

```text
                    Formal Review — anytime
        ─────────────────────────────────────────────

Set Goal
   │
   ▼
Requirements → Design → Frontend → Backend → Test → Verify → Check Goal
                  │
                  └──────── Prototype anytime after Design ────────→

        increasing specification / implementation detail ─────────→
```
