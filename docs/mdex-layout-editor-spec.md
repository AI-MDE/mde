# MDEX Layout Editor Specification

## 1. Purpose

The Layout Editor defines **regions of a screen**.

It answers only:

> **How is the available space divided into regions?**

It does **not** know about Entities, Attributes, Operations, repository objects, controls, widgets, rendering, or styling.

Those belong to later layers.

---

## 2. Core Model

There are only two structural concepts: **Cell** and **Group**.

### Cell

A **Cell** is a rectangular region of the layout.

Every layout starts with one root Cell.

A Cell may be empty, or it may contain a Group.

### Group

A **Group** divides a Cell into two or more child Cells.

A Group has:

```text
orientation: horizontal | vertical
cells: [...]
sizes: [...]
```

The model is recursive:

```text
Layout
└── Root Cell
    └── Group?
        ├── Cell
        │   └── Group?
        │       ├── Cell
        │       └── Cell
        ├── Cell
        └── Cell
```

This recursive structure can represent the complete layout.

---

## 3. Initial Layout

A new layout contains exactly one Cell:

```text
┌─────────────────────────────────────┐
│                                     │
│                Cell                 │
│                                     │
└─────────────────────────────────────┘
```

There is no Group yet.

---

## 4. Select a Cell

Clicking a Cell selects it.

Only one Cell is selected at a time.

The selected Cell is visually highlighted and exposes its available operations.

Selection does not modify the layout.

---

## 5. Split a Cell

**Any Cell can be split.**

Splitting a Cell creates a **new Group inside that Cell**.

The user chooses:

```text
Horizontal   N
Vertical     N
```

For example, `Split Horizontal → 3` creates:

```text
Root Cell
└── Group H
    ├── Cell A
    ├── Cell B
    └── Cell C
```

Visually:

```text
┌────────────┬────────────┬────────────┐
│     A      │     B      │     C      │
└────────────┴────────────┴────────────┘
```

`Split Vertical → 3` creates:

```text
┌─────────────────────────────────────┐
│                  A                  │
├─────────────────────────────────────┤
│                  B                  │
├─────────────────────────────────────┤
│                  C                  │
└─────────────────────────────────────┘
```

New child Cells receive equal sizes.

---

## 6. Recursive Splitting

Every child remains a normal Cell and therefore can itself be split.

Example:

```text
┌────────────┬────────────┬────────────┐
│            │     B1     │            │
│     A      ├────────────┤     C      │
│            │     B2     │            │
└────────────┴────────────┴────────────┘
```

Model:

```text
Root
└── Group H
    ├── A
    ├── B
    │   └── Group V
    │       ├── B1
    │       └── B2
    └── C
```

There is no special distinction between a row Cell and a column Cell. The **parent Group determines the direction**.

---

## 7. Add a Sibling

Every non-root Cell belongs to a Group.

A sibling can be added immediately before or after the selected Cell **within that same Group**.

For a horizontal Group:

```text
              selected
                  ↓
┌──────────┬──────────┬──────────┐
│    A     │    B     │    C     │
└──────────┴──────────┴──────────┘
           +←        →+
```

The controls mean:

- `+ left` — add sibling immediately before the selected Cell.
- `+ right` — add sibling immediately after the selected Cell.

For a vertical Group:

```text
       ┌──────────────┐
       │      A       │
       ├──────────────┤
  + ↑  │      B       │
       ├──────────────┤
  + ↓  │      C       │
       └──────────────┘
```

Internally these are the same operations:

```text
addSibling(cell, before)
addSibling(cell, after)
```

The Group orientation determines where the new Cell appears.

---

## 8. Sibling Size After Add

KISS rule:

> **Adding a sibling redistributes the Group equally.**

Before:

```text
50% | 50%
```

Add another:

```text
33.33% | 33.33% | 33.33%
```

Add another:

```text
25% | 25% | 25% | 25%
```

Users can resize afterward.

---

## 9. Resize

Boundaries between sibling Cells are draggable.

Example:

```text
Before

┌────────────┬────────────┬────────────┐
│    33%     │    33%     │    34%     │
└────────────┴────────────┴────────────┘
             ↔
```

After dragging:

```text
┌────────────────┬────────┬────────────┐
│      45%       │  21%   │    34%     │
└────────────────┴────────┴────────────┘
```

### Resize Rule

Dragging a boundary affects **only the two Cells sharing that boundary**.

Other siblings remain unchanged.

Sizes are stored as **relative proportions**, not pixels.

The same behavior applies vertically.

Nested Groups resize independently.

---

## 10. Remove a Cell

Any non-root Cell can be removed.

Example:

```text
Before

┌──────────┬──────────┬──────────┐
│    A     │    B     │    C     │
└──────────┴──────────┴──────────┘
```

Remove B:

```text
┌────────────────┬────────────────┐
│       A        │       C        │
└────────────────┴────────────────┘
```

KISS rule:

> Remaining siblings are redistributed equally.

If the Cell contains a nested Group, removing the Cell removes its **entire subtree**.

The editor asks for confirmation when a subtree will be removed.

---

## 11. Group Collapse

A Group requires at least **two child Cells**.

If removing a Cell would leave only one child, the redundant Group is automatically collapsed.

Before:

```text
Cell
└── Group
    ├── A
    └── B
```

Remove B.

Do not retain:

```text
Cell
└── Group
    └── A
```

Instead simplify the structure so the surviving Cell takes the place of the unnecessary Group.

This keeps the tree normalized.

---

## 12. Unsplit

A Cell containing a Group can be returned to a simple Cell.

Before:

```text
Cell
└── Group H
    ├── A
    ├── B
    └── C
```

After **Unsplit**:

```text
Cell
```

All descendants are removed.

Confirmation is required.

Because Layout contains only structure, there is no repository content to protect at this layer.

---

## 13. Naming

Cells have stable internal IDs, for example:

```text
cell-a73f
cell-b921
```

Names or labels may optionally be assigned:

```text
header
main
sidebar
footer
```

The ID is identity.

The name is human-readable and may later be used by the Placement Editor.

Renaming a Cell must **not** change its ID.

---

## 14. Persistence

A layout artifact should remain structural and minimal:

```json
{
  "type": "layout",
  "name": "standard-detail",
  "root": {
    "id": "root",
    "group": {
      "orientation": "horizontal",
      "sizes": [25, 50, 25],
      "cells": [
        {
          "id": "left",
          "name": "left"
        },
        {
          "id": "center",
          "name": "center",
          "group": {
            "orientation": "vertical",
            "sizes": [30, 70],
            "cells": [
              {
                "id": "top",
                "name": "top"
              },
              {
                "id": "main",
                "name": "main"
              }
            ]
          }
        },
        {
          "id": "right",
          "name": "right"
        }
      ]
    }
  }
}
```

No repository references belong in the Layout artifact.

---

## 15. Layout Editor Operations

| Operation | Applies to | Result |
|---|---|---|
| **Select** | Cell | Select Cell |
| **Split H** | Cell | Create horizontal Group with N Cells |
| **Split V** | Cell | Create vertical Group with N Cells |
| **+ Before** | Non-root Cell | Add sibling before |
| **+ After** | Non-root Cell | Add sibling after |
| **Resize** | Sibling boundary | Adjust two sibling proportions |
| **Remove** | Non-root Cell | Remove Cell/subtree |
| **Unsplit** | Cell containing Group | Remove nested Group |
| **Rename** | Cell | Change display name |
| **Save** | Layout | Persist layout |

---

## 16. Acceptance Test Scenarios

| # | Scenario | Expected |
|---:|---|---|
| 1 | Create layout | One root Cell |
| 2 | Split root H × 2 | Two equal Cells |
| 3 | Split root H × 3 | Three equal Cells |
| 4 | Split root V × 3 | Three equal vertical Cells |
| 5 | Split child Cell | Nested Group created only in selected Cell |
| 6 | Deep recursive split | Arbitrary nesting works |
| 7 | Add sibling left | New Cell immediately before selected horizontal sibling |
| 8 | Add sibling right | New Cell immediately after selected horizontal sibling |
| 9 | Add sibling above | New Cell before selected vertical sibling |
| 10 | Add sibling below | New Cell after selected vertical sibling |
| 11 | Add sibling | Group sizes redistribute equally |
| 12 | Resize divider | Only adjacent siblings change |
| 13 | Nested resize | Parent Group sizes remain unchanged |
| 14 | Remove Cell | Cell disappears and siblings redistribute |
| 15 | Remove nested Cell | Entire subtree disappears |
| 16 | Remove to one sibling | Redundant Group collapses |
| 17 | Unsplit | Cell becomes simple Cell |
| 18 | Rename | Name changes; ID does not |
| 19 | Save/reload | Exact hierarchy, IDs, names and sizes restored |
| 20 | JSON round-trip | Save → load → save produces semantically identical layout |

---

## 17. Scope Boundary

> **The Layout Editor creates regions. It does not place application knowledge into those regions.**

The separate **Placement Editor** takes a saved Layout plus a Repository and determines what application knowledge is placed into each Cell.

This separation keeps the Layout Editor small, reusable, and independent of the application model.
