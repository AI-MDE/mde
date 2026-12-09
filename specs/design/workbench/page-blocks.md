# Page blocks, styles, commands and page mode

How a component reaches the page and the other components. Built in tools 0.4.38; tool ids and
labels added in 0.4.41. Requirements: [Workbench extensibility](../../requirements/workbench/extensibility.md) E1–E4, E8.

## Named blocks

A named block is a place in the page where tools of one kind go. `core/ui/Slot.js` names them;
`index.html` declares each once as `<div class="slot" data-slot="<name>">`. A block is
`display: contents`: its tools sit in the surrounding layout (the toolbar's row) as if written there. Each block has a label and a purpose (`SlotInfo` in `Slot.js`), shown by the customizer.

| Block | `Slot` | Where | Holds |
|---|---|---|---|
| `document-tools` | `DocumentTools` | the document's toolbar | every tool for the open document |
| `tree-tools` | `TreeTools` | the left panel, above the tree's filter | counts and shortcuts about the tree |
| `details-sections` | `DetailsSections` | the right panel's Details tab, under the file's information | sections about the page |
| `title-tools` | `TitleTools` | beside the Workbench's title | the project switcher |
| `header-tools` | `HeaderTools` | the header, right of the title | the review picker, search, the current user |
| `footer-tools` | `FooterTools` | the left panel's footer | the theme |
| `panel-sections` | `PanelSections` | the right panel's Details tab, at its end | sections about the project (changed files) |

Added in 0.4.44: `title-tools`, `header-tools`, `footer-tools`, `panel-sections` (the controls the
core used to hide by its own selectors). More blocks are added as components move (the right panel's
tabs, the left panel's activity list).

## Tools

A **tool** is every element of a block with the same id. Each has:

| | The core's tools | A component's tools |
|---|---|---|
| id | `data-slot-item` in `index.html` | the contribution's `id` |
| label (what the customizer lists) | `data-slot-label` | the contribution's `label` |
| own position | `data-slot-order` (100 when absent: `DEFAULT_SLOT_ORDER`) | the contribution's `order` |
| owner | the core (`shell`) | its family, tagged `data-family` |

Lower positions come first. The tools today:

| Block | Position | Id | Label | Owner |
|---|---|---|---|---|
| document-tools | 5 | `entity-data-live` | Live (entity data) | entity-data |
| document-tools | 10 | `annotations-toolbar` | Annotate and Suggest | annotations |
| document-tools | 100 | `core.edit` | Edit (with Save and Cancel) | core |
| document-tools | 110 | `core.contents` | Contents | core |
| document-tools | 120 | `core.stacked-pages` | Stacked pages | core |
| tree-tools | 10 | `annotations-count` | Annotations count | annotations |
| details-sections | 10 | `annotations-page` | Page annotations | annotations |
| details-sections | 100 | `review-feedback` | Review feedback | review (still written in `index.html`, until review moves) |
| title-tools | 100 | `core.project-switcher` | Project switcher | core |
| header-tools | 50 | `review-picker` | Review picker | review (still written in `index.html`, until review moves) |
| header-tools | 100 | `core.search` | Search box | core |
| header-tools | 110 | `core.current-user` | Current user | core |
| footer-tools | 100 | `core.theme` | Theme selector | core |
| panel-sections | 100 | `core.changed-files` | Changed files | core |

A component's tool ids are its own; the core's start with `core.`.

## A slot contribution

```js
extensions.slots.register("<family>", {
  id: "entity-data-live",            // the tool's id, stable: the customizer saves by it
  label: "Live (entity data)",       // what the customizer lists
  slot: Slot.DocumentTools,
  order: 5,                          // its own position
  render: () => element | element[], // its markup, built by the component
});
```

`core/ui/PageSlots.js` `mount()` runs once, after the components have registered and before their
startup: it links the registered stylesheets once each, inserts each contribution's elements at
their position, tags them (`data-family`, `data-slot-item`, `data-slot-label`, `data-slot-order`),
then applies the Workbench's arrangement of the tools ([Customizer](customizer.md)). A contribution
whose block is missing is reported; the others still mount. A component's markup lives in its
folder (`families/annotations/AnnotationsChrome.js`); `PageSlots.elementsFrom(document, html)`
builds elements from it.

## Styles

A component registers its stylesheet (`extensions.styles.register(family, "/families/<id>/<id>.css")`);
`PageSlots` links it. A component that is off is not loaded, so neither is its CSS. `style.css`
holds the core's rules only; a family's chrome left in `index.html` is hidden when its family is off
(`body[data-families-off~="<id>"] [data-family="<id>"]`).

## Commands

`core/Commands.js`: what a component can do, registered under an id and run by anyone with that id.

- `register(owner, { id, label, run })`: one owner per id; a second registration is refused.
- `run(id, args)`: the owner's answer; `undefined` when nobody registered it (its component is off).
- `has(id)`, `list()`, `removeOwner(owner)`.

| Id | Owner | Does |
|---|---|---|
| `annotations.open-view` | annotations | shows every annotation in one list |
| `annotations.set-mode` | annotations | `{ on }`: annotate mode on or off |

An event says what happened; a command asks for something.

## Page mode

`core/PageMode.js`: a component working on the open page says so, and the core reacts without
knowing which component it is.

- `enter(mode)`, `leave(mode)`: publish `PageModeChanged { mode, on }`; entering also publishes `PageWorkStarted { by: mode }`.
- `isOn(mode?)`: whether that mode, or any, is on.
- Modes today: `annotate`, `suggest` (annotations); `customize` (the core's Customize mode, [Customizer](customizer.md#customize-mode-release-2-built-in-0443)).
- While any mode is on, stacked pages do not open links beside the page (`page-stack.js`); on `PageWorkStarted`, the document's tab is kept (`doc-tabs.js`).
