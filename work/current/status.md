# Status: Workbench separation and customization

Updated 2026-12-08. Tools 0.4.45, uncommitted, on branch `workbench-core-plugins`. Tests and build
for 0.4.35–0.4.45 are to be run by the user.

## Done

| Version | What | Spec |
|---|---|---|
| 0.4.34 | Security: `RequestGuard` (unknown hosts and cross-site requests refused), `127.0.0.1` by default, no saves under dot-folders | — |
| 0.4.35 | Step 1: the extension registries, client and server | [architecture](../../specs/architecture/workbench.md#the-extension-points) |
| 0.4.36 | Step 2a: annotations' server part in `src/families/annotations/` | [architecture](../../specs/architecture/workbench.md) |
| 0.4.37 | Step 2b: annotations decoupled through `CurrentPage` and events | [event model](../../specs/design/workbench/event-model.md) |
| 0.4.38 | Step 2c: named blocks, component styles, commands, page mode; annotations in `families/annotations/` | [page blocks](../../specs/design/workbench/page-blocks.md) |
| 0.4.39 | The event model: `CurrentDocument`, `DocumentInfo`, the catalog; Live moved to entity data | [event model](../../specs/design/workbench/event-model.md) |
| 0.4.40 | Every conditional tool follows the open document; Edit and Contents no longer stay on a view | [event model](../../specs/design/workbench/event-model.md#conditional-tools) |
| 0.4.41 | Customizer release 1: Settings → Tools, `"tools"` in `workbench.config.json` | [customizer](../../specs/design/workbench/customizer.md) |
| 0.4.42 | MDE's own specs (`specs/`) and this Current Work; code points to the specs | [specs](../../specs/README.md) |
| 0.4.43 | Customizer release 2: Customize mode on the live page | [customizer](../../specs/design/workbench/customizer.md#customize-mode-release-2-built-in-0443) |
| 0.4.44 | Settings by component: each declares its settings and views (`families.json`); Plugins and tools in one tab; header, footer and panel controls are tools | [settings](../../specs/design/workbench/settings.md) |
| 0.4.45 | Mermaid diagrams laid out with ELK (core setting Diagram layout: ELK or Standard); `@mermaid-js/layout-elk` 0.2.3 vendored | [diagrams](../../specs/design/workbench/diagrams.md) |

## Next

| # | Step | Done when |
|---|---|---|
| — | Customizer, later releases: layout, then behaviour | each specified in [customizer](../../specs/design/workbench/customizer.md) before it is built |
| 3 | `FileService` split: a core `DocumentService` and a `method-documents` component with document enhancers, save validators and path resolvers | no Method word in the core; the core context declares core keys only |
| 4 | Review, then AI Assist, running app, custom views, entity data: one component per step, as annotations | each removes its placeholders from `app.js` and its rules from `style.css`; review's section leaves `index.html` |
| 5 | The server kernel: a `Router` with middleware; a `ProjectBundle` class composes a project's services; the rest of the security fixes | `main.ts` and `dispatch.ts` hold no route list |
| 6 | The shell: what is left in `app.js` and `style.css` is the core's, split into classes | `app.js` has no placeholders; `style.css` is `core.css` |

Each step ends with the tests passing and a tools version, and updates the specs it changes.

## Measures

- placeholders left in `app.js`: about 71 at the start; annotations' removed in 0.4.37;
- lines of `style.css` moved into components: annotations' 52 rules in 0.4.38;
- the size of the core against the components; the boundary tests' checks.

## Open items

- `app-host.js` and `review.js` mark their chrome `data-annotations-ui` so annotations ignores it; a core attribute should replace it.
- AI Assist's mode is still read by the core's project context (`context.ts`), and the core's `WorkbenchPlugins` type still lists it; both move with step 3 (the core context holding core keys only).
- Suggest hides only when the core says no document is open; a way of opening the running app that skips navigation could leave it shown. A browser test on an app page would show it.
