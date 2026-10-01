---
type: concept-type
title: Navigation Diagram
description: The page-to-page map of the user interface, from entry points to the pages they lead to.
icon: 🗺️
extends: diagram
---

# Navigation Diagram

Shows the user interface as a map: entry points, primary pages, and the navigation actions between them. It depicts the [Page](page.md) concepts; it does not define them. Maintain it when the application has a user interface.

## Owner and location

Design owns it. Place it in `docs/diagrams/navigation.md`, under `## Navigation`.

## Content

- One node per page, named as its Page concept, grouped by capability where that helps.
- One edge per real navigation action defined in a page.
- Landing and entry pages clearly identifiable. Split into several diagrams when one becomes unreadable.

## Maintain

Create it with the first page designs. Update it whenever a page or a navigation action is added, renamed, or removed. It must agree with the pages' actual client-side navigation.

## Representation

A Mermaid `flowchart` in a Markdown fence.
