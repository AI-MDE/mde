---
type: concept-type
title: Page
description: An independently meaningful presentation and interaction surface.
icon: 🖥️
---

# Page

A Page defines an independently meaningful presentation and interaction surface. Its rules and checks are in the [ui-design](../../targets/design/ui-design.md) Target.

## Location

One file per page: `specs/design/pages/<page>.md`. Every page appears in the [UI Catalog](ui-catalog.md).

## Structure

- Purpose
- Users
- Page Pattern (`pagePattern.primary`, optional `pagePattern.composed`, and the reason when it is `Custom`)
- Presents
- Inputs
- Actions
- States
- Navigation
- Related Use Cases
- Semantic Bindings
- Composition, when the page coordinates several views

A page's references are written so a tool can follow them (`mde verify` checks them):

- **Users** link the [Role](../requirements/role.md) specs of the roles that use the page.
- **Actions**: an action that changes or fetches data names the entity operation it invokes as `` `entity.op` ``: the entity's file name, then the operation's name from its Operations list, lower-cased and hyphenated (`` `employee.create` ``, `` `employee.deactivate` ``). An action that only navigates links the page it opens.
- **Navigation** links the page specs it leads to.

## Page patterns

Proven page shapes a page names as its pattern:

1. **Search–Filter–List** — discover or narrow a collection, then open a result.
2. **Profile** — one routable business object: an identity and status header, Detail panels, dependent or related panels, and panel-owned actions. Profile is a page, never a panel.
3. **Parent–Children** — one parent context with dependent child collections and child-scoped add and edit.
4. **Compare–Match** — sources for human comparison, or system-evaluated match results.
5. **Summary–Drilldown** — summaries or measures that lead to the supporting collection and detail.
6. **Custom** — a page no preferred pattern fits.

Patterns may compose; for example staffing uses Search–Filter–List with Compare–Match.

## Composition

A page that coordinates several views is composed from business concepts, not controls or widgets:

```text
Page
  -> Canvas
      -> Panel
```

- **Page** — the identifiable, routable unit; composed of one or more canvases.
- **Canvas** — a composition surface that coordinates one or more panels.
- **Panel** — the smallest business UI unit, with one source, one purpose, and a set of services.

A page spec using composition declares its route and context, its canvases and their types, the panels in each canvas with source, type, purpose, placement, and services, the relationships and subpanels, and each panel action.

### Canvas types

`Standard` / `MultiPanel` (ordinary page or workspace), `Dashboard` (KPI, status, summary, and alert panels), `Calendar` (objects by date), `Timeline` (objects on a time axis), `Kanban` (objects by workflow state), `Map` (location surface), `Diagram` (ERD, BPMN, architecture, flowchart), `Workflow` (process stage navigation or progress), `Custom` (explicitly described).

### Panel

Each panel records:

- **Panel Type**: `Search`, `Filter`, `List`, `Grid`, `Tree`, `Detail`, `Form`, `Editor`, `Summary`, `Info`, `Chart`, `Comparison`, `MatchResult`, or `StateTransition`. `Tree` is a panel type, not a canvas.
- **Source**: `Entity`, `View`, or `Relationship`.
- **Purpose**: `Maintenance` (the canonical place its source is maintained) or `Reference` (context, with a way to open the source's own Maintenance page).
- **Placement**: layout guidance such as `Primary`, `Side`, `Bottom`, or `Inline`.
- **Services**: what the user can do in the panel (below).
- **Actions**: its terminal or committing operations (below).

### Panel actions

Each modifying action belongs to one panel and declares:

- **Label** — the visible action name;
- **Operation** — the entity or use-case operation it performs;
- **Target** — normally derived from the owning panel and its relationships;
- **Terminal For** — the panel context it completes or abandons, when applicable;
- **Result** — the business result or state change;
- **Navigation** — the destination after success, when applicable.

### List behaviors

A List panel is one of two kinds:

| List panel | read | edit | delete | add |
|---|---|---|---|---|
| **List** (navigating) | yes | select, then open the record's Maintenance page | select, then delete | open an add surface |
| **List with in-place edit** | yes | select, then edit in the row | select, then delete | add in the row |

### Panel services

- `Edit` — create or modify the panel's source where allowed, including a lifecycle state change, committed by Save.
- `Operate` — expose use-case operations (Promote Employee, Transfer, Send Reminder), listed by name.
- `Open` — open the source's own Maintenance page.
- `Inspect` — show technical, audit, or system details on request.
- `Order` — user-defined ordering.
- `Transfer` — move, copy, or link items between panels.
- `Select`, `Filter` — choose or narrow, for Reference panels.

### Panel relationships

Why panels appear together and how they coordinate:

- `Dependent` / `Child` — target records belong to the source object.
- `Selected` / `Detail` — target shows the record selected in the source.
- `Reference` — target supplies related context it neither owns nor maintains.
- `Compare` — sources are presented for human comparison.
- `Match` — the system evaluates compatibility and shows score, gaps, conflicts, or eligibility.
- `Aggregate` / `Summary` — target summarizes the source collection.
- `Compose` / `Result` — several sources contribute to a working or result object.
- `Control` / `Filter` — source criteria control the target collection.

### Subpanels

A subpanel is owned by a parent panel or panel action and inherits its context; it does not establish a page context of its own.

- `Info` — read-only metadata: identity, provenance, ownership, version, timestamps, lifecycle state, and audit or history navigation.
- `StateTransition` — previews a governed lifecycle change (current state, new state, impact, applicable rules); it changes nothing until its owning action commits.
