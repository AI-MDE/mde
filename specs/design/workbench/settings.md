# Settings: each component's own

The Workbench's Settings page and what it saves, arranged by component. Built in tools 0.4.44.
Requirements: [Workbench extensibility](../../requirements/workbench/extensibility.md) E9,
[Workbench customization](../../requirements/workbench/customization.md) C11.

## The rule

The core's Settings code names no component. Each component **declares** what can be set for it
in its family's entry in `tools/src/workbench/families.json`; the core reads the declarations,
draws them, checks what is saved against them, and saves them. The core's own settings are
declared the same way, by the core family (`shell`).

## What a component declares

In its family's entry:

```json
{
  "id": "ai-assist",
  "switch": "aiAssist",
  "settings": [
    { "key": "aiAssist", "label": "Mode", "kind": "choice", "default": "live", "site": "demo",
      "choices": [{ "value": "live", "label": "Live" }, { "value": "demo", "label": "Demo" }, { "value": "off", "label": "Off" }],
      "description": "Live calls the configured AI; Demo answers with the prompt it would send; Off switches AI Assist off." }
  ],
  "views": [
    { "key": "timeline", "label": "Timeline", "links": "#timelineNav", "description": "…" }
  ]
}
```

| Declaration | Fields | Meaning |
|---|---|---|
| a setting | `key`, `label`, `description`, `kind` (`boolean` or `choice`), `choices` (for a choice: `{ value, label }`), `default`, `site` | a value of the Workbench's configuration, saved in `"plugins"` under `key` (keys are unique across families). `site` is its value in the read-only site preset; absent, the default. |
| the switch setting | the family's `switch` names one of its settings | that setting's `off` (or `false`) also switches the family off, and the family off makes it `off`: one switch, shown as one row |
| a view | `key` (its id in the view registry), `label`, `description`, `links` (a selector of what opens it, in the component's own markup) | a view that can be turned off; saved in `"views"` as `{ "<key>": false }`; turned off, what opens it is hidden and opening it says it is off |
| tools | none: a component's tools are its slot contributions ([Page blocks](page-blocks.md#tools)) | listed from the page |

The core family declares the Workbench's own settings (Editing, Changed files (file watching and live refresh; off by default, decided 2026-12-09), Content search, Log
files, Diagram layout ([Diagrams](diagrams.md))) and views (Types, Tags, Graph). A declaration is checked when the manifest is read: a key
used twice, a choice setting without choices, or a default that is not one of them is a problem the
boundary test reports.

## What is saved

`workbench.config.json`, for every project the Workbench serves:

| Key | Holds | Applied |
|---|---|---|
| `plugins` | each declared setting's value (`{ "<key>": value }`) | on save: the projects are rebuilt and the page reloads |
| `families` | a family off: `{ "<id>": false }` | the same |
| `views` | a view off: `{ "<key>": false }` | at once |
| `tools` | the tools' arrangement ([Customizer](customizer.md)) | at once |

A value is checked against its declaration: a key no family declares, or a value not of its kind
or not one of its choices, is refused (400), on save and at startup alike.

**The old `navigation` key** (0.4.27–0.4.43: header, footer and right-panel controls hidden by the
core's selectors) is read as the tools' arrangement: each control hidden there is that tool hidden
(`projectSwitcher` → `title-tools`/`core.project-switcher`, `reviewPicker` →
`header-tools`/`review-picker`, `search` → `header-tools`/`core.search`, `currentUser` →
`header-tools`/`core.current-user`, `theme` → `footer-tools`/`core.theme`, `changedFilesList` →
`panel-sections`/`core.changed-files`). The next save writes it as `tools` and drops `navigation`.

## The page

Settings has three tabs:

| Tab | What |
|---|---|
| **Navigation** | the left panel: the project's `navigation.yaml` |
| **Plugins and tools** | each component, the core first: its switch, its settings, its views, its tools |
| **This project** | the open project's folder views |

**Plugins and tools** draws one group per component, from the server's `components` (each
family's declarations and state) and the page's tools (`ToolLayout.describe`):

- the group's title: the component's label and class (core, plugin, method plugin), and its switch (on or off; for a family with a switch setting, that setting's choice);
- **Settings**: its declared settings;
- **Views**: its views, each on or off;
- **Tools**: its tools in the page, each shown or not, with the block it is in; a component that is off says its tools are not in the page;
- above the groups: **✎ Arrange on the page** (Customize mode: the tools' order is arranged there) and **Own order everywhere** (every tool back in its own place; hidden ones stay hidden).

One Save saves the tab. Settings and families need a reload, which the page does after saving;
views and tools apply at once.

## The server

`src/server/family-settings.ts`, class `DeclaredSettings`, from the manifest:

- `all()`: every setting, with its family;
- `valuesFrom(rawPlugins, site)`: the configuration's values, each checked, defaults filled; the site preset's values when `site`;
- `check(change)`: a change from the page, refused when a key or value is not allowed;
- `views()`: every view, with its family.

`GET /api/workbench-settings` answers `components` (each family: id, class, label, on, switch,
settings, views), `views` (for the client's hiding), the values (`saved`, `running`), and
`display` (`views`, `tools`). `PUT` takes `{ plugins, families, views, tools }`.
