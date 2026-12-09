# The customizer

Changes how the Workbench looks and behaves, for every project it serves. Release 1 (the tools in
the named blocks) built in tools 0.4.41. Requirements:
[Workbench customization](../../requirements/workbench/customization.md).

## The model

Saved in the Workbench's own configuration file, `workbench.config.json`, key `"tools"`. It
keeps only what differs from each tool's own place ([Page blocks](page-blocks.md#tools)):

```json
"tools": {
  "document-tools": {
    "core.contents": { "order": 5 },
    "entity-data-live": { "hidden": true }
  }
}
```

| Part | Rule |
|---|---|
| block | one of the named blocks ([Page blocks](page-blocks.md#named-blocks)) |
| tool id | letters, digits, `.`, `_`, `-`; up to 80 characters; starts with a letter or digit |
| `hidden` | `true` hides the tool; absent or `false` shows it (`false` is not kept) |
| `order` | a whole number from 0 to 10000: the tool's position instead of its own |
| nothing differs | no `"tools"` key |

A tool not in the page (its family off, or gone) keeps its entry. The file is read on every page
load: no restart.

## Server

`tools/src/workbench/src/server/tool-layout.ts`, class `ToolLayoutSettings`:

- `fromFile(raw)`: what the file says, cleaned (unknown blocks, bad ids and default values dropped); never refuses.
- `check(given)`: a change from the Settings page; anything malformed is refused (400) with what is wrong.
- `forFile(arrangement)`: the key's value, or none when empty.

`GET /api/workbench-settings` answers the arrangement as `display.tools` and the blocks as
`toolBlocks`. `PUT /api/workbench-settings { tools }` replaces the whole arrangement; a save
without `tools` leaves it. A read-only site saves nothing (403).

## Client

`public/workbench/core/ui/ToolLayout.js`, class `ToolLayout`, one per page (`ToolLayout.shared`):

- `update(arrangement)`: takes the saved arrangement. `NavPreferences` gives it on every page load and after a save.
- `apply(page)`: in each block, gives every tool its position (the arrangement's, else its own, kept in `data-slot-own-order`), moves its elements together, and marks hidden ones `data-slot-hidden`. Moves nothing when nothing changed, so focus is kept. `PageSlots.mount()` applies it once the components' tools are in.
- `describe(page)`: each block with its tools in place: id, label, owner, own position, position, hidden.
- `ToolLayout.blockArrangement(rows)`: what the file keeps of a block arranged by the user: nothing when every tool is in its own place and shown; the hidden ones; and, once the order is not their own, every tool's new position (10, 20, …).

`style.css`: `[data-slot-hidden] { display: none !important; }`. It wins over a tool showing
itself (Live on an entity, Edit on a markdown file).

## The page

Release 1 (0.4.41) had a Tools tab of its own, by block. Since 0.4.44 the tools are shown with
their component, in Settings → **Plugins and tools** ([Settings](settings.md#the-page)): each
tool shown or not; the order is arranged in Customize mode (**✎ Arrange on the page**), and **Own
order everywhere** puts every tool back in its own place. The tools are read from the live page
(`describe`), so the list holds the core's and those of every component that is on. Save applies the
arrangement at once (`NavPreferences.apply`).

## Customize mode (release 2, built in 0.4.43)

On the live page, the same model. `public/workbench/components/customize-mode.js`, class
`CustomizeMode` (core, one per page: `CustomizeMode.shared`).

**Entering.** **✎ Customize** in the left panel's footer, beside the theme, or **Customize on
the page** in Settings → Tools. A read-only site shows neither (the settings' `canSave`). Entering
turns the page mode `customize` on ([Page blocks](page-blocks.md#page-mode)).

**While customizing:**
- A bar at the top of the page says what to do, with **Save** and **Cancel**.
- Each block starts with its name, and each tool is outlined. Every tool shows, even one its own rule hides now (Live on a page that is not an entity), so it can be arranged. A tool of several elements (Edit with Save and Cancel) shows by its first one.
- A hidden tool shows faded and struck through.
- **Drag** a tool onto another of the same block to put it there (before it, or after it past its middle). A tool cannot leave its block.
- **Click** a tool, or press Space or Enter on it, to hide or show it. The tool itself does not act: no click reaches it.
- **Arrow keys** on a focused tool move it: ← or ↑ earlier, → or ↓ later.
- Each change is shown at once on the page (a working arrangement applied in place of the saved one).

**Leaving:**
- **Save** sends the whole arrangement (`PUT /api/workbench-settings { tools }`): each block as arranged, plus what the file says of tools not in the page. It is applied like a save from Settings (`NavPreferences.apply`); the mode ends. A refused save says why, and the mode stays.
- **Cancel**, or Escape, puts the page back as saved; the mode ends.
- What Save writes is the same as the Tools tab's: `ToolLayout.blockArrangement` per block.

## Later releases

Layout (panels, the right panel's tabs, widths), behaviour (defaults, absorbing the browser-stored
preferences and the server's UI-mode flags) and, if decided, named profiles: each a key of the same
file, specified here before it is built.
