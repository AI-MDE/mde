# The Workbench navigation model

Status: agreed 2026-12-01. Built in tools 0.4.29 (`src/services/navigation/`), edited on Settings >
Navigation. Built: the panel parts, tabs (tree tabs and the activity tab), folder and file items
and groups of them, `@` locations, `order`, buttons. Not yet: `concepts` and `link` items (read,
checked, not shown), `pages`, `groupBy`, `types`, folder `items`, `icon`, `after`, the user layer
(`hide`), and merging by id: a project's file replaces the default whole.

## 1. Why

Navigation is defined today in six places, each with its own shape:

| Where | What it defines |
|---|---|
| `workbench.json` `navigation` | the tree; an entry's kind is guessed from its shape (a string, `{source}`, `{tool}`, nested) |
| `workbench.json` `views` | a separate map, keyed by folder path, of the page a folder opens |
| `context.ts` and the Workbench's own `workbench.json` | the default tree and default views, built from `mde.json` |
| the Method's `folder-catalog.json` | labels and types of spec folders |
| `NavigationService` code | typed folders (the ABE rule) and the folder names inside a capability that are not entities |
| `index.html` | the Work section, the Types/Tags/Graph buttons, the footer |

This model puts all of it in one readable file, with explicit kinds and stable ids.

## 2. Principles

1. **Folders are subjects; files are typed.** A folder is a subject (Inventory); a subfolder is a
   narrower subject (Inventory › Stock Item). A file has a type, from its `type:` front matter.
   A folder never has a type.
2. **A subject may have an owner:** the spec named after the folder (`inventory/inventory.md`),
   else its `README.md`. The owner gives the subject its label, icon and landing page.
3. **Every item has one explicit kind and a stable id.** Nothing is guessed from an item's shape.
4. **Three layers, merged by id:** the Workbench's defaults, then the project, then the user.

## 3. The left panel

Top to bottom:

| Part | What |
|---|---|
| `notes` | the notes count; opens the annotations |
| `find` | Find by name: filters the active tab's tree as you type |
| `type-filter` | filter by type: the types present, with their icons and counts |
| `status-filter` | filter by review or history status (section 8) |
| `tabs` | the tabs, each one tree or one list of items |
| `buttons` | one row: Types, Tags, Graph, Settings |

The header search (names and contents, all tabs) stays in the header. The footer keeps the
version and the theme.

## 4. The file

`navigation.yaml`, at the project root beside `workbench.json`. YAML, so it reads easily and
takes comments.

| Layer | Where | Can |
|---|---|---|
| Defaults | the Workbench's own `navigation.yaml` (section 10) | everything |
| Project | `navigation.yaml` at the project root | add tabs and items, change them (same id), hide them, reorder |
| User | `workbench.config.json` `"navigation": { "hide": [ids] }` | hide items, for every project (the Settings page writes this) |

Plugin families contribute their own items (Timeline, Reviews, …); an item of a family that is
off is not shown.

## 5. Tabs and items

```yaml
# each key is a part of the panel; leave one out to hide it
notes:
find:
filters: [type, status]      # one row
tabs:
  - id: application          # a tab with items
    label: Application
    items: [ … ]
  - id: method
    label: Method
    folder: "@method"        # a tab that is one folder shows its contents directly
buttons: [types, tags, graph, settings]
```

A **tab** has an `id`, a `label`, and either `items` or one `folder` (with the folder options
below). The active tab is remembered per project. Opening a page that is in another tab's tree
switches to that tab.

An **item** has these fields:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | unique across the file, kebab-case: `specs`, `all-entities` |
| `label` | no | the text shown; default: the owner's title, else the folder or file name |
| `icon` | no | default: the owner's type icon, else the kind's |
| `hidden` | no | `true` hides it (used to hide a default) |
| `after` | no | the id it comes after; default: its place in the list |

…and exactly one of these keys, which is its kind:

| Key | Kind | Shows |
|---|---|---|
| `folder` | a subject | the folder and its subfolders, read from disk |
| `concepts` | a list by type | every file of one type, wherever it is: `concepts: entity` |
| `view` | a built-in view | `types`, `tags`, `graph`, `timeline`, `current`, `roles`, `notes`, `annotations`, `settings` |
| `list` | a live list | `reviews`, `releases`, `git-issues`: expandable, loaded when opened |
| `file` | one file | that file |
| `link` | an external page | a URL, in a new tab |
| `items` | a group | its child items, under a label with no folder |

### Options of `folder`

| Option | Meaning |
|---|---|
| `order` | the order of its contents: names of subfolders, files and its own `items` ids; `"*"` is everything not named, in the usual order (files, then folders, alphabetically). Without it, the usual order. |
| `items` | extra items shown among its contents (Work's Reviews, Releases, …); `order` places them |
| `page` | the folder's landing page; default: its owner, else none |
| `pages` | landing pages of its subfolders, by path relative to it: `{ requirements: views/requirements.md }` |
| `groupBy` | `none` (default: as on disk) or `type` (its files under type headings: Entities, Use cases, Events…) |
| `types` | only files of these types: `[entity, use-case]` |
| `exclude` | folder names never shown, besides git-ignored folders and the global `exclude` |

### Options of `concepts`

| Option | Meaning |
|---|---|
| `within` | only under this folder |
| `groupBy` | `none` or `subject` (grouped by the folder they are in) |

### Locations

A `folder`, `page` or `file` is a path relative to the project, or one of these:

| Name | Is |
|---|---|
| `@specs`, `@app`, `@work`, `@evidence`, `@method` | the areas `mde.json` names |
| `@mde-docs` | MDE's own documentation: beside the Method in the MDE repository, else in the installed package. Left out when the project is MDE itself. |

## 6. How subjects and files show

- **A subject (folder):** labelled by its owner's title, else its name; its owner's type icon,
  else a folder icon. Clicking it opens its landing page (`pages`, else its owner, else nothing)
  and opens or closes it. Its owner is listed first, in bold.
- **A file:** its type's icon from the Meta-model; the type filter filters by it.

## 7. Writing a project's navigation

1. **Write nothing to get the defaults** (section 10). Write only what you change.
2. **Add an item:** a new `id` and one kind key.
3. **Change a default:** an item with the same `id` and only the fields to change:
   `{ id: specs, groupBy: type }`.
4. **Hide a default:** `{ id: evidence, hidden: true }`.
5. **Give a subject a landing page:** put it in the folder as its owner (`<folder>/<folder>.md`)
   or as `README.md`. `page` and `pages` are for a page that lives elsewhere.
6. **Keep subjects as folders:** one folder per subject, kebab-case; a subject's specs of any type
   inside it; narrower subjects as subfolders.
7. **Errors** (shown in the Workbench, and by `mde verify`): two items with one id; an item with no
   kind or two; an unknown view, list or `@` name; a path outside the project.

## 8. The status filter

Narrows the tree to files with one status; combines with the name and type filters. A status is
offered only while it applies, with its count:

| Group | Statuses | While |
|---|---|---|
| History | Not committed; Changed since the last package | the project is in git (the review family's `/api/vcs/status`) |
| History | Changed while open | files changed on disk this session |
| Review | Changed in the review; Not reviewed; Looks correct; Needs change; Needs clarification; Not applicable | a review is open |
| Plan | Impacted by plan | a selected plan impacts files |

## 9. Settings

The Settings page's navigation controls become the item ids: hiding an item writes its id to
`workbench.config.json` `"navigation": { "hide": [...] }`. The interim `"navigation": { "graph": false }`
(tools 0.4.16, by CSS selector) is read as `hide: [graph]` and rewritten on save.

## 10. The defaults

```yaml
notes:
find:
filters: [type, status]

tabs:
  - id: application
    label: Application
    items:
      - id: specs
        label: Specs
        folder: "@specs"
        order: [requirements, architecture, design, "*"]
        pages:
          requirements: "@builtin/views/requirements.md"
          architecture: "@builtin/views/architecture.md"
          design: "@builtin/views/design.md"
      - { id: docs, label: Docs, folder: docs }          # shown only when docs/ exists
      - { id: app, label: App, folder: "@app", page: "@builtin/views/app.md" }
      - id: work
        label: Work
        folder: "@work"
        page: "@builtin/views/work.md"
        order: [goal.md, "*"]
      - { id: evidence, label: Evidence, folder: "@evidence" }

  - id: method
    label: Method
    items:
      - { id: method, label: Method, folder: "@method" }
      - { id: mde-docs, label: MDE Docs, folder: "@mde-docs" }

  - id: activity
    label: Activity
    items:
      - { id: timeline, view: timeline }
      - { id: reviews, list: reviews }
      - { id: releases, list: releases }
      - { id: git-issues, list: git-issues }

buttons: [types, tags, graph, settings]
```

`@builtin/…` is a page of the Workbench's own (today's built-in folder views). Settings' "Copy to
edit" copies one into the project's `views/` and writes the project's `pages` entry.

A project with no `mde.json` (a folder browsed as it is) gets one tab, Files, with the folder.

## 11. Today's shapes, read as the model

`workbench.json`'s `navigation` and `views` keep working: when there is no `navigation.yaml`, they
are read as it, and `mde update-app` writes the file from them.

| Today | Becomes |
|---|---|
| `"Specs": "./specs"` | `{ id: specs, label: Specs, folder: ./specs }` |
| `"Roles": { "source": "roles" }` | `{ id: roles, view: roles }` |
| `{ "source": "entities" }` | `{ concepts: entity }` |
| a nested object | `{ items: [ … ] }` |
| `"views": { "specs/requirements": "views/requirements.md" }` | `pages` on the folder item that holds it |
| the Work section, Types/Tags/Graph in `index.html` | the Activity tab's items and `buttons` |
| `"navigation": { "graph": false }` (0.4.16) | `"navigation": { "hide": [graph] }` |

## 12. Building it

1. Read `navigation.yaml` (defaults, project, user), merge by id, check it, and resolve `@` names:
   one server class, answering the tree with tabs (`/api/tree`) and the errors.
2. The client draws the panel from it: tabs from the answer (replacing the label rule in
   `components/tree-tabs.js`), `order`, folder `items`, `pages`, `groupBy`.
3. Families contribute their items and buttons; `index.html` loses the hard-coded chrome.
4. Settings hides items by id; the 0.4.16 selectors go.
5. Subjects: owners give labels, icons and landing pages; the ABE rule in `NavigationService` goes
   (with the ABE removal).
6. `mde verify` and the Workbench report the file's errors; `mde update-app` writes the file from
   `workbench.json`.
