---
type: concept-type
title: UI Catalog
description: The inventory of every panel in the user interface, one row per panel.
icon: 🗂️
---

# UI Catalog

The panel inventory: every page, its canvas, and each panel within it, in one table, so the whole user interface is visible in one place. It is the Meta-model's collection form for panels: rows, not separate concept files. Its rules and checks are in the [ui-design](../../targets/design/ui-design.md) Target.

## Location

One per application: `specs/design/ui-catalog.md`.

## Structure

A table with one row per panel; a page's columns repeat on each of its panel rows:

| Page | Route | Capability | Canvas Type | Panel | Panel Type | Source | Purpose | Services |
|---|---|---|---|---|---|---|---|---|
| employee-profile | /employees/:id | employee-records | MultiPanel | employee | Detail | Employee | Maintenance | Edit, Operate |
| employee-profile | /employees/:id | employee-records | MultiPanel | skills | List | Relationship (Employee↔Skill) | Maintenance | Edit |
| employee-profile | /employees/:id | employee-records | MultiPanel | assignments | List | Relationship (Employee↔Assignment) | Reference | Open |

- **Page, Route, Capability, Canvas Type** — the page-level columns.
- **Panel, Panel Type, Source, Purpose, Services** — the panel's name and its fields from the [Page](page.md) composition.
The **Page** column is the page id: its page spec's file name (`employee-profile`), so each row leads to its spec. A route belongs to one page.

Entity operations that deliberately have no page are listed under `## Operations without a page`, one `` `entity.op` `` per line with the reason (a system job, an API-only integration), so an intentional omission is distinguishable from a missing page.

