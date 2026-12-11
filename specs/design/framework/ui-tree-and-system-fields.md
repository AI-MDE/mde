---
type: design
title: UI framework — a tree for nested records; system fields read-only
status: built (pages 0.20.0, runtime 0.23.0); the parent tree picker in the form still to build
date: 2026-12-10
---

# UI framework: a tree for nested records; system fields read-only

**The UI framework** is `@omnibuilder/pages` (mdex `packages/pages`), owned by this work from 2026-12-10.

## 1. A tree for nested records (projects with sub-projects)

**When:** an entity has a parent of its own kind: it applies the Method's optional Feature
[`hierarchy`](../../../method/optional-features/data/hierarchy.md) (its `parent` parameter names the
relationship, default `parent`), or it has a reference to itself.

**What the profile page draws:** its list as a **tree**:
- each record under its parent, indented, the roots first;
- a branch folds and unfolds (▸ ▾), with its number of children;
- the search and filters keep the matching records and the branches that lead to them;
- choosing a node chooses the record, as a list row does: its detail opens beside it;
- "New" under a node makes a child of it (the parent filled in and fixed);
- the folding is kept per page (`localStorage`).

**In the record's form,** the parent is chosen from the same tree (a tree picker), never itself or one of its own
descendants.

**Built as:** a panel type of the framework's own, `Tree` (`src/react/TreePanel.jsx`), registered the way the
Gantt and Kanban panels are; profile pages choose it by convention for such an entity, and `ui.json`'s
`profiles.<Entity>.view: "list"` keeps the flat list.

**The runtime's side** (the backend's): the `hierarchy` Feature realized, `HierarchyFeature`. Its promises:
- a record can't become its own ancestor (`no-cycle`);
- `maxDepth`;
- `deleteWithChildren`: refuse (default), cascade, reparent.

Today the Feature is not realized: a self-reference works, but nothing refuses a loop.

**Tried on:** pages-demo, its `Project` given a `parent` (sub-projects), with seed records nested two levels.

## 2. System fields read-only

**System fields** are the values the system sets, never a person:
- the key, when generated;
- an attribute marked `generated` or `readOnly` in the design;
- the attributes a Feature adds (`audit-trail`'s created and updated, when and by whom;
  `optimistic-concurrency`'s `version`; `soft-delete`'s `deactivatedAt`).

**Today:**
- the model marks them read-only (`RuntimeModel`: `readOnly`), and an existing record's form shows them as text;
- **but a new record's form makes every field editable**, the id and timestamps included;
- a key the person supplies (not generated) must stay editable on a new record.

**The change:**
- **`system`**, a mark on such a field (the model, then each panel's field): never an input, new record or not.
  The key is `system` only when generated.
- **Drawn as the system's:** muted, with a small lock and the tooltip "Set by the system". A new record shows
  "set when saved" in place of a value.
- **Never sent:** a create or update never sends a system field, even if a page's own code put one in the draft.
- **The runtime refuses one anyway:** a client that sends a generated or Feature-set attribute gets it ignored
  (today's behaviour for audit fields) or refused (`invalid-input`) when it differs. That is the backend's guarantee;
  the UI's is that a person is never offered the field.
