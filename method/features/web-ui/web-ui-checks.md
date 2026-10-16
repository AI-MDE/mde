---
type: feature
kind: build
id: web-ui-checks
title: Web UI checks across Features
origin: mde
impacts:
  - web-ui
---

# Web UI checks across Features

## Purpose

Checks of the Web UI Target that span several of its Features, so they belong to none of them alone.

## Verify

- `pages-built` [web-ui · check] Is every page the application reports in its page inventory built, reading the real API (`mde verify`, Pages built row)?
  ```check
  Then every page reported must be built on the real API
  ```
- `specs-on-pages` [web-ui · check] Is every entity, operation, and use case of the Specs on a page (`mde verify`, Specs on pages row)?
  ```check
  Then every entity, operation, and use case of the Specs must be on a page
  ```

## Audit

- Are empty, loading, error, success, and access-denied states represented, styling composed from the design system and the stack's UI profile, and important elements given stable selectors?
- Does each page link to the primary pages with real routing, does any rendered workflow match its stages, and does the shell show the acting user top right with sign out?
- Are the role switcher and guided workflows present when they apply and only behind the development flag? Do guided workflows follow the workflow's stages and route into the live pages?
