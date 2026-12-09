# Workbench extensibility

Status: agreed with the user, 2026-12-08. Built: tools 0.4.35–0.4.40.

## Why

The Workbench is a thin core plus optional components: annotations, running app, review, AI
Assist, entity data, custom views and method documents (the user's names). Before, components were
wired into the core and into each other: their buttons were written in the core's page, the core
showed and hid them, and components called each other's functions. A component could not be
switched off or changed without touching the others.

## What the Workbench must do

| # | Requirement |
|---|---|
| E1 | A component adds its own buttons, counts and panels to the page, in places the Workbench names (named blocks), at a position it chooses. The core's page never names a component's element. |
| E2 | The Workbench defines the named blocks. A block holds every tool of one kind: **document tools** (every tool for the open document), **tree tools** (above the tree's filter), **Details sections** (sections about the page in the right panel). More blocks are added as components move. |
| E3 | A component brings its own styles. A component that is off loads neither its code nor its styles. |
| E4 | Components never call each other. A component asks for something with a **command** (by id); it learns what happened from **events**. |
| E5 | Many tools are **conditional** (Live only on an entity, Suggest only on prose, Edit only on an editable file). Every change of the open document is announced, with what a component needs to decide: its path, title, type, name, whether it is editable, its version, whether it shows prose. A component never reads the page or another component's state to decide. |
| E6 | Without a document (a view, Home, a page that could not be opened), no document tool shows. A saved file is a new version, announced like any change. |
| E7 | A component that starts late sees the document already open, then every change. |
| E8 | While a component works on the page (annotating, suggesting), the core knows it without knowing the component: page links do not open beside the page, and the page's tab is kept. |
| E9 | A component declares its own settings and the views it can turn off; the Settings page shows them with the component, and the core's Settings code names no component. |

## Acceptance

- The core's files (`index.html`, `style.css`, the shell's modules) name no component's element, class or rule. Checked by tests.
- Each tool in the document tools follows the open document; leaving a file for a view removes Edit and Contents.
- A component switched off leaves no element, rule or command behind.

Design: [Page blocks](../../design/workbench/page-blocks.md), [Event model](../../design/workbench/event-model.md), [Settings](../../design/workbench/settings.md). Architecture: [Workbench: core and components](../../architecture/workbench.md).
