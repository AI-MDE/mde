# Workbench customization

Status: agreed with the user, 2026-12-08. Release 1 built in tools 0.4.41, release 2 in 0.4.43; the rest to build.

## Why

The user asked for a customizer: "a tool to modify the behavior of the workbench to allow
different customization, layouts, and behavior". Before it, what could be changed was spread over
five places, each with its own shape: `workbench.config.json` (plugins, families, hidden controls,
views), `navigation.yaml` (the left panel), the project's `workbench.json` (the page each folder
opens), the server's UI-mode flags, and about twenty browser-stored preferences (widths, collapsed
panels, theme, the right panel's tab, stacked pages).

## Decisions (the user, 2026-12-08)

| Question | Decision |
|---|---|
| Who a customization applies to | **The whole Workbench**: one customization for everyone it serves, saved in `workbench.config.json`. No project or per-user layers. |
| How people customize | **Both** a Customize page and an in-place Customize mode on the live page, on **one model**. The page first. |
| What release 1 covers | **The tools in the named blocks**: show, hide and reorder each tool. |

## What the Workbench must do

| # | Requirement | Release |
|---|---|---|
| C1 | List every tool in each named block, the core's and the components' that are on, in their current order, each with a readable name. | 1 (built) |
| C2 | Hide or show any tool. A hidden tool stays hidden even when its own rule would show it (Live on an entity). | 1 (built) |
| C3 | Move a tool up or down within its block, and put a block back in its tools' own order. | 1 (built) |
| C4 | Save for the whole Workbench, applied at once without reloading or restarting. Keep only what differs from the defaults, readable in `workbench.config.json`. | 1 (built) |
| C5 | Keep the arrangement of a tool whose component is off, for when it is on again. | 1 (built) |
| C6 | A read-only site shows the arrangement and changes nothing. | 1 (built) |
| C7 | **Customize mode**: on the live page, drag a tool within its block, hide or show it, then Save or Cancel; the same model as the page. Usable from the keyboard. | 2 (built) |
| C8 | **Layout**: which panels show, the right panel's tabs and their order, default widths and collapsed state. | later |
| C9 | **Behaviour**: defaults such as stacked pages, theme, edit on or off, absorbing the server's UI-mode flags and the browser-stored preferences. | later |
| C11 | **One place per component** (the user, 2026-12-08: "merge tools and plugins"): the Settings page shows each component, the core first, with its switch, its settings, its views and its tools together. The header's, footer's and right panel's controls are tools like the others. | 2 (built in 0.4.44) |
| C10 | **Named profiles**: saved arrangements to switch between (Reviewer, Designer, Read-only site). Not decided. | not decided |

Design: [Customizer](../../design/workbench/customizer.md), [Settings](../../design/workbench/settings.md).
