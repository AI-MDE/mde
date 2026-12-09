# Diagrams: Mermaid layout

The Workbench draws the Mermaid blocks in a page (```` ```mermaid ```` fences, `{{diagram:type}}`
embeds) in the browser with the vendored Mermaid. This spec covers how those diagrams are laid out.

## The problem

Mermaid's standard layout (dagre) places the boxes rank by rank. It is not built to keep lines from
crossing. A data model with more than about fifteen entities, such as a project's conceptual ERD,
ends up with lines crossing each other and passing behind boxes.

## The decision

| Decision | Choice | Why |
|---|---|---|
| Layout engine | ELK (Eclipse Layout Kernel), through Mermaid's own layout plugin `@mermaid-js/layout-elk` | It is Mermaid's supported way to use ELK. ELK's layered algorithm minimises crossings and routes edges around boxes. The spec files stay Mermaid. |
| Default | ELK | The diagrams that suffer are the ones people read most (data models). |
| Where it is chosen | a core setting, **Diagram layout** (`plugins.diagramLayout`: `elk` or `standard`), on the Settings page | The whole Workbench uses one layout; Standard is there in case ELK draws a diagram worse. |
| The spec files | unchanged: no `layout: elk` front matter or `%%{init}%%` in them | The layout is how the Workbench shows a diagram, not part of the spec. The same files still render anywhere Mermaid does (GitHub, editors). |
| ELK's options | `mergeEdges: true`, `nodePlacementStrategy: NETWORK_SIMPLEX` | Edges between the same two boxes share one line, and boxes are placed to keep edges short and straight. |
| Version | `@mermaid-js/layout-elk` 0.2.3 (MIT) | The 0.2 line is the one for Mermaid 11, which the Workbench vendors (11.13.0); 1.x needs Mermaid 12. |
| A diagram's own choice | a diagram that sets its own layout (`%%{init: {"layout": …}}%%` or front matter) keeps it | Mermaid applies a diagram's own configuration over the site's. |

Later, not decided: a per-project default, and a layout choice per diagram type, for example ELK for
ERDs and the standard layout for flowcharts.

## How it works

- `components/object-links-mermaid.js`, class `MermaidLayout`: before the diagrams on a page are
  drawn, it reads the setting from the running configuration (`NavPreferences.running`, from
  `/api/workbench-settings`).
  - **ELK:** the first time, it imports the plugin's loaders and registers them with
    `mermaid.registerLayoutLoaders`. It then initialises Mermaid with `layout: "elk"` and the
    options above.
  - **Standard:** it initialises Mermaid with `layout: "dagre"`.
  - **ELK cannot be loaded:** it logs a warning and draws with the standard layout. A diagram is
    never left blank. A diagram Mermaid cannot parse shows its source, as before.
- Pages that do not load the settings (the entity data page) use the default, ELK.
- A change on the Settings page applies to the diagrams drawn after it; a page already open keeps
  its drawing until it is opened again.

## The vendored files

`public/workbench/vendor/mermaid-layout-elk/` holds:

- the package's browser entry `mermaid-layout-elk.esm.min.mjs`;
- the chunks the entry reaches (`chunks/mermaid-layout-elk.esm.min/`), with their relative paths
  kept;
- its `LICENSE`.

The `.map` files are left out. The files total about 4.9 MB, are loaded only when a diagram is
drawn with ELK, and are cached by the browser after that. The package's `core` build was not used:
it is no smaller, and it imports packages by name, which a browser cannot resolve without a
bundler.

To upgrade:

1. Take the 0.2.x release matching the vendored Mermaid's major version.
2. Copy its entry and every chunk the entry imports, transitively.
3. Replace the folder.
