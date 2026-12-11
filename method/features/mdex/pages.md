---
type: feature
kind: build
id: mdex-pages
title: The framework's pages
origin: mde
impacts:
  - mdex
default: n/a
---

# The framework's pages

## Purpose

On the MDE runtime the pages are the framework's (`@omnibuilder/pages`): a profile page per main entity, dashboards,
navigation by role, designed in place. The application writes a page of its own only for what they can't do.

## Applicability

Applies to an application on the `mde-runtime` stack with a user interface.

## Impact on mdex

- **By convention, with no page written:** each main entity's profile (its list, the chosen record, the records that
  refer to it, its parts edited in place), the operations each role may run, dashboards from the design's measures,
  and a menu per role. What the conventions leave open is chosen in the UI definition, **one file per page**:
  `specs/design/ui.json` holds only what is the whole application's (`navigation` per role, `style`), and
  `specs/design/pages/<page id>.json` each page the conventions don't give as it is: a profile page's overrides
  (`entity`, and `profile`: columns, filters, hidden fields, children, and `sequence`, the attribute that keeps its records in order: its list, or its tree with children within their parent, is in that order, people move a record up or down (and, in a tree, drag it under another parent, its children following), and Save writes the new order), a dashboard or a page of the application's own
  (`page`). A page that needs nothing has no file. Each is valid against `@omnibuilder/runtime/schemas/ui.schema.json`
  (`$defs/pageFile` for a page's file); `mde verify` checks them as the runtime will.
- **Layouts** are the page designer's, saved in the page's own file (`layout`, `panels`) by whoever designs the page in
  place: never written by the agent.
- **A page of its own, only for what a profile page can't do** (a step-by-step flow, a measure no condition can say):
  a page JSON (its `context`, `lookups`, `panels`, `layout`) passed to `<RuntimeApp pages={{ … }} />`, using the
  framework's panel types or the application's own registered ones (`Extensions`). Every call to the runtime goes
  through one module, `app/frontend/src/api.ts`.
- **A link names an entity and a function,** never a page: the page set you wrote in the UI design (its pages, the
  entity or use case each serves) says which page performs it; the running application serves the same as its page
  catalog (`/meta/ui/catalog`). `mde pages` writes that catalog to a file only when there is a capability design.
- Help comes from each attribute's and entity's `description` in the design: write descriptions for what the name
  doesn't make obvious.

## Verify

- `pages-built` [mdex · check] Did the last `mde:build` (the pages, for production) pass?
  ```check
  Then the last `mde:build` must have passed
  ```
- `pages-by-framework` [mdex · ask] Are the pages the framework's, with a page of the application's own only where a
  profile page can't serve, written as page JSON, each passing the page check, every call through `api.ts`?

## Audit

- Is any page of the application's own doing what a profile page or a dashboard already does? Name it, with the
  framework's page that serves.
- Does any page call the runtime other than through `api.ts`, or name another page directly instead of an entity
  and a function?
