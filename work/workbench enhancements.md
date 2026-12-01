# MDE Workbench — Architecture and Enhancement Plan

## 1. Objective

Evolve MDE Workbench into a comprehensive, AI-enabled, model-driven knowledge and engineering workspace.

Workbench combines four complementary capabilities:

- **Knowledge Management:** Documents, concepts, relationships, search and navigation.
- **Visual Modeling:** Diagrams, whiteboards and graphical exploration.
- **Work Management:** Reviews, annotations, feedback, publishing and configurable workflows.
- **Engineering Management:** Requirements, architecture, design, implementation, verification and evidence.

These capabilities are supported by a common metamodel and a Git-backed repository.

The objective is not to replicate Confluence, Jira or other individual products, but to provide an integrated environment in which knowledge, behavior, work and engineering are connected.

## 2. Architectural Principles

- Git and ordinary repository files remain the authoritative source of knowledge.
- Workbench is an environment for viewing, editing, managing and acting on repository artifacts.
- The metamodel defines the structure, relationships, presentation and available behavior of concepts.
- Actions and business rules are implemented in procedural code, with metadata defining their interfaces and bindings.
- AI agents and human users operate on the same knowledge and work artifacts.
- Existing Workbench functionality should be extended rather than replaced.
- Derived indexes, caches and search databases must be rebuildable.
- Workbench must remain useful outside the MDE engineering methodology.
- Advanced collaboration and workflow capabilities are optional.
- Avoid introducing a proprietary knowledge database or a mandatory external workflow engine.

## 3. High-Level Architecture

```text
                    Workbench
                         |
   +---------------------+----------------------+
   |                     |                      |
 Knowledge            Visual                  Work
 Management           Modeling                Management
   |                     |                      |
   +---------------------+----------------------+
                         |
              Generic Workbench Services
                         |
       Discovery, Search, Navigation, Editing
       Relationships, Actions, Rules, Lifecycle
       History, Authorization, Notifications
                         |
                     Metamodel
                         |
       Concepts, Properties, Relationships
       Actions, Rules, Presentation, Lifecycle
                         |
                  Repository / Git
                         |
       Documents, Models, Code, Diagrams
       Work Records, Verification, Evidence
```

MDE supplies an engineering methodology and metamodel. Other projects may supply different or additional concept definitions and methods.

### 3.1 Core and plugins

Workbench is a thin core plus optional plugins. The core is the generic services above and the everyday interface: tree, document viewer, project selector, navigation, editing and search. Annotation, review, publishing, whiteboards and notifications are plugins that use the core's services. A project that does not use a plugin does not load it. The Tier column in section 15 assigns each enhancement to the core or a plugin; the assignment is a proposal. Section 5.9 describes how plugins contribute views and navigation.

#### 3.1.1 Current structure

A partial core and plugin split exists. This is what the source tree shows at tools 0.4.0.

**Server**

- `CORE_CONTRACT` (`server/contracts.ts`) describes the core: the static UI shell, live reload, file browsing and navigation, concept listing and app metadata, present in every edition.
- The core dispatcher (`server/dispatch.ts`) always serves the file, navigation, version-control, review, AI and application-run routes, and part of the annotation routes.
- A lazily loaded runtime module adds the model-aware plugins in `server/plugins.ts`: `annotations`, `design` and `diagramPages`. Each declares the context keys it needs and receives only those. They run in a fixed order. They load on the first runtime request for a project.
- The Workbench's own configuration has four switches (`changedFiles`, `edit`, `aiAssist`, `logs`) and a `site` preset that turns them off for a read-only deployment. `edit` covers every write except annotations, notes, reviews and AI Assist.

**Client**

- `services/plugins.js` lists 24 optional modules: 11 components and 13 views. Each has a `deps` function and an `apply` function that exchange functions with a shared `shell` object. The order is fixed by hand, and some modules import each other.
- Nine more modules sit outside that list: `project-switcher`, `doc-tabs`, `link-preview`, `page-render`, `page-stack`, `diagram-zoom`, `ai-activity`, `entity-data-view` and `use-case-walkthrough`. How they are loaded was not traced.

**Gaps**

- The server has three plugins and the client has 24 modules, and nothing says which belong together.
- Reviews, version control, AI and application run are served by the core dispatcher, not by plugins, so they are always present.
- Annotation routes are served from both the core dispatcher and the `annotations` plugin.
- The four switches do not map to plugins. Annotations and reviews have no switch of their own.
- Core modules (tree, document viewer, search) are in the same list as optional ones.

#### 3.1.2 Proposed boundary

There are three classes, not two. The third follows from the principle that Workbench must remain useful outside the MDE method (section 2).

- **Core:** present in every deployment.
- **Plugin:** optional and generic, useful on any repository.
- **Method plugin:** optional, and meaningful only for a project that uses the MDE method and model.

Each family below is one unit: one manifest names its client modules, its server handlers and its switch. The classification is a proposal. Whether review and the work tree depend on MDE-specific records was not checked.

| Family | Class | Client modules | Server | Switch |
|---|---|---|---|---|
| Shell and navigation | Core | `tree-nav`, `doc-viewer`, `search`, `file-details`, `layout-controls`, `theme`, `ui-modes`, `project-switcher`, `doc-tabs`, `link-preview`, `page-render`, `page-stack`, `diagram-zoom`, `object-links-mermaid`, `concepts-view` (Types, Tags, Graph) | Routes for files, navigation, picker, wizard and page view | None; `edit` governs writes |
| Annotations | Plugin | `annotations` | Annotation routes, one place; `annotations` plugin | New |
| Review and change management | Plugin | `review`, `work-tree`, `current-releases-view`, `timeline-view`, `pr-package`, `plan-impact` | Review and version-control routes | New; `changedFiles` stays for file watching |
| AI Assist | Plugin | `ai-assist`, `ai-activity` | AI routes | `aiAssist` (live, demo, off) |
| Running application | Method plugin | `app-host`, `app-run-view`, `prototype-view` | Application-run routes | New |
| Design and engineering views | Method plugin | `product-dashboard`, `roles-notes-view`, `page-spec-view`, `system-tab` | `design` and `diagramPages` plugins; design, pages and misc routes | New |
| Entity data window | Method plugin | `entity-data-view`, `use-case-walkthrough` | Runtime API | New |

**Rules**

1. The shell loads core modules directly. They are not in the plugin list.
2. A plugin may use core services through the contribution API (5.9). The core never imports a plugin.
3. A plugin does not import another family's modules. Within a family, modules may use each other.
4. A switch turns a whole family off on both sides: its routes answer not found and its client modules do not load.
5. A test checks rules 2 and 3 by scanning imports, so the boundary cannot erode.

## 4. Executable Metamodel

### 4.1 Existing capabilities

Workbench already discovers concept types from repository artifacts and supports:

- Concept definitions.
- Type metadata.
- Markdown frontmatter.
- Structured JSON artifacts.
- Relationships and references.
- Concept graphs.
- Type and tag views.
- Specialized presentation.

The enhancement is to extend the metamodel from describing knowledge to also defining its available behavior.

### 4.2 Concept definition

Each Concept may define:

| Element | Purpose |
|---|---|
| Identity | Identifies instances of the Concept |
| Properties | Defines its information structure |
| Relationships | Connects it to other Concepts |
| Presentation | Defines available views and editors |
| Actions | Defines operations users or agents can invoke |
| Rules | Defines constraints and business policies |
| Lifecycle | Defines states and permitted transitions |
| Events | Identifies significant occurrences |
| Permissions | Defines who may perform actions |
| Workflow | Optionally coordinates its activities |

Not every Concept requires every element.

A simple document may have properties and presentation only. A Review may have relationships, actions, rules and a lifecycle.

Where these definitions are authored is an open decision for WB-22. They should live with the concept definitions already in the design and model, not in a second Workbench-only file, so that there is one source.

### 4.3 Actions

Actions represent operations that can be performed on a Concept instance.

Examples:

- Approve a Review.
- Resolve an Annotation.
- Publish a Publication.
- Archive a Document.
- Create a Decision.
- Request clarification.

An action definition identifies its name, applicable conditions, required inputs, permission requirements and implementation binding.

Workbench discovers applicable actions and presents them in context.

A common Action Service invokes registered implementations.

**Binding rule.** A binding names an implementation by registered identifier only. The server resolves the identifier against a registry of implementations that ship with the Workbench or that an administrator installs. A binding may never name a file path, module or script taken from a repository artifact: anyone with write access can edit those files, and the binding would run their code. An unknown identifier is a validation error. Users and AI agents invoke actions through the same registry.

### 4.4 Business rules

Business rules determine what is permitted, required or prohibited.

Examples:

- A publication must reference a committed revision.
- A reviewer cannot approve a review with unresolved blocking findings when the applicable policy prohibits it.
- An annotation cannot be marked verified without supporting verification evidence.
- Only authorized users can approve a publication.

Business rules remain procedural code. The metamodel identifies their purpose and implementation bindings.

Rules must be enforced by the server, not merely by disabling user interface controls.

### 4.5 Lifecycle

A Concept may define its lifecycle through states and transitions.

Transitions are performed through actions and validated by applicable rules.

The lifecycle service records:

- Previous state.
- New state.
- Action performed.
- Actor.
- Timestamp.
- Outcome.
- Supporting information.

Simple lifecycles should not require a workflow engine.

### 4.6 Extensibility

Projects should be able to introduce additional Concepts without developing a complete Workbench subsystem for each.

Examples include:

- Policy.
- Decision.
- Risk.
- Issue.
- Change Request.
- Finding.
- Work Request.
- Project.
- Approval.
- Release.

Generic discovery, presentation, search, relationships, actions and lifecycle services should support these Concepts.

Specialized viewers may be provided when necessary.

## 5. Knowledge Management Enhancements

### 5.1 Document rendering and editing

**Existing:** Markdown rendering, raw Markdown editing, document navigation, tables, links, diagrams and version-checked saves.

**Enhancements:**

- Improved Markdown editor with formatting controls.
- Split-screen editing and preview.
- Document and artifact creation.
- Heading, table, hyperlink and code insertion tools.
- Draft preservation.
- Unsaved-change warnings.
- Safe document rename and move.
- Link maintenance when artifacts move.
- Conflict reconciliation.

Markdown remains the underlying document format.

### 5.2 Full-text search

**Existing:** Search matches filenames and selected concept names.

**Enhancements:**

- Search document contents.
- Search headings, descriptions, properties, identifiers and tags.
- Return highlighted matching text.
- Navigate directly to a matching section.
- Filter by Concept type, project and knowledge area.
- Rank and deduplicate results.
- Update the index when repository files change.
- Exclude secrets, binary files and ignored folders.

Exclusion is by rule. Files ignored by Git, files on a configured exclusion list (for example `.env` files, key and certificate files) and binary types are never indexed. A content scan for common credential patterns may flag indexed text, but it is best-effort and does not replace the path rules.

Use a lightweight, rebuildable local search index. SQLite full-text search is a candidate, subject to evaluation.

### 5.3 Cross-project search

Extend the existing multi-project architecture to support:

- Current-project search.
- Search across authorized projects.
- Search across shared knowledge and methods.
- Project identification in every result.
- Direct navigation to the originating project and artifact.

Search must respect the user's access permissions. The index is built once per workspace and permissions are applied when a query runs. A project the user cannot read contributes no results, counts or snippets.

### 5.4 Relationships and backlinks

**Existing:** Incoming and outgoing references, Markdown links, structured relationships and concept graphs.

No new relationship subsystem is required.

**Enhancements:**

- Include ordinary Markdown documents without declared Concept types.
- Distinguish document references from semantic relationships.
- Detect broken links.
- Preserve section-level references.
- Use stable artifact identities where available.
- Correct inconsistencies between tag views and artifact Details.
- Support link-aware artifact renaming.

### 5.5 Relationship graphs

Extend the existing Graph view with:

- Local neighborhood around a selected artifact.
- Incoming and outgoing relationship filters.
- Relationship type filters.
- Expand and collapse related nodes.
- Navigation to the corresponding artifact.
- Identification of unresolved references.
- Impact exploration.

Avoid automatically treating every document reference as an engineering dependency.

### 5.6 Document history and comparison

**Existing:** Git history, changed-file monitoring and review-specific differences.

**Enhancements:**

- Open historical document versions.
- Compare any two revisions.
- Compare the working document against a committed version.
- Show rendered and source-level differences.
- Navigate through change history.
- Identify additions, deletions and modifications.
- Restore historical content as a new working-tree change.
- Link reviews and annotation resolutions to specific revisions.

Git remains responsible for version control.

### 5.7 Navigation

**Existing:** Configurable navigation trees, folder views, tabs, project switching, Types, Tags and Graph views.

**Enhancements:**

- Clickable breadcrumbs.
- Favorites.
- Recently visited artifacts.
- Improved navigation configuration validation.
- Saved filters and views.
- Direct links to document sections.
- Configurable project landing pages.
- Improved navigation for non-engineering projects.

Do not introduce a separate spaces-and-pages hierarchy.

### 5.8 Templates and artifact creation

Use the existing metamodel and method definitions to drive artifact creation.

Workbench should offer:

- Available Concept types.
- Applicable templates.
- Required properties.
- Suggested repository locations.
- Naming conventions.
- Initial content.
- Validation.

Support ordinary Markdown document creation as well as method-defined artifacts.

### 5.9 View and navigation architecture

The aim is that plugins and projects can add views and navigation without touching the shell, and that each new view stops adding another special case.

**How it works today** (checked against the source tree at tools 0.4.0):

- Navigation is the `navigation` object in the project's app configuration. A string is a file leaf, a nested object is a group, `{ "source": ... }` is a dynamic leaf and `{ "tool": ... }` is a tool leaf. NavigationService turns the dynamic sources (entities, use cases, pages, roles, notes) into pseudo-paths such as `entity:Employee`, `roles:` and `notes:`, in an if-chain of its own.
- The client decides what to show in `loadFile`. It compares `roles:` and `notes:` as strings and sends everything else to the server (`/api/file`), which renders HTML by artifact type. The result is written into fixed page elements (`docTitle`, `doc`, `docLiveBtn`).
- Optional client modules are an ordered list of contracts. Each contract's `deps` and `apply` pass functions to and from a shared `shell` object. Order matters, and some modules import each other directly (the work tree imports the review module).
- The router already gives each view a lifetime: `setCurrentPath` returns a view with an abort signal and cleanup hooks. This is the right foundation.

So adding a view means editing the server renderer, `loadFile`, the plugin list and the tree, and a new kind of tree node means editing the service. How the Types, Tags and Graph navigators are built was not examined.

**Proposed structure.** Four pieces, each replacing a special case with a registry.

1. **Addresses.** Everything the Workbench can show has an address, `scheme:id#fragment`. A bare path is a `file:` address. `entity:Employee`, `use-case:X`, `page:id`, `roles:` and `notes:` become addresses of their own schemes, and new kinds (`view:work/reviews`, `whiteboard:...`) need no new parsing. Links, history, search results, annotations and recent items store addresses.

2. **View registry.** A view is registered with an identifier, a match, a loader and declared capabilities.
   - Match: scheme, concept type, file extension or glob, and optionally a mode (read or edit). The highest priority wins, and a project may override the choice for a concept type in configuration.
   - Loader: the view loads on first use, so a view nobody opens costs nothing (6.5).
   - Capabilities: editable, annotatable, has details, has history. The shell reads them to show the matching controls, instead of each view reaching into the shell.
   - The server resolves an address to a view identifier, because it knows the concept types and the user's permissions, and returns it with the data. The client maps the identifier to a module. The matching rules live in one place.

3. **View contract.** A view is `mount(host, context)` and returns a handle with a title, breadcrumb, details, `canReload` and `dispose`. The context carries the address, the router's abort signal and a narrow services object (fetch, navigate, annotate, search, events). A view draws only inside its host and sets its title through the handle. It does not reach into the shell's elements or functions.

4. **Contribution API.** A plugin exports `activate(api)` and registers what it adds: views, navigators, node providers, right-panel tabs, actions and event handlers. A plugin lists the plugins it requires, and the loader orders them, so the hand-kept order goes away. Plugins reach each other through registered services, not imports. A plugin loads on an activation event: startup, a matching address, or use of its navigator or provider.

**Navigation on the same footing**

- **Node providers.** Each dynamic source (entities, use cases, pages, roles, notes) becomes a registered provider that returns nodes for a configuration entry. NavigationService only walks the configuration and asks providers, so a new node kind is a new provider.
- **New node kinds in configuration:** a query node (a saved query whose results are its children, live), a view node (the address of a view) and a group. Existing string, object, source and tool entries keep their meaning.
- **Navigators.** The left panel's alternative lenses (tree, types, tags, graph, later work) become registered navigators with one interface: given the project, produce a selection model and render it. Which navigators a deployment offers is configuration, filtered by the user's permissions on the server.
- Saved views (5.7) and navigation query nodes use the same query.

**Custom views at three levels**

1. Configuration only: choose the view and presentation for a concept type, with columns, grouping and sort.
2. Declarative views: a view artifact in the repository names a renderer (table, cards, board, timeline, graph) and a query over concepts: type, tags, property conditions, relationships and text. It is data, not code. The query is a fixed set of conditions, not a programming language (section 18).
3. Code views: a plugin supplied with the Workbench, or a project-supplied view. Project-supplied code runs in a sandboxed iframe behind the same message contract as whiteboards (6.5): get context, query, navigate, open artifact. It never runs in the shell, and it cannot name server code (4.3).

Level 2 is the metamodel's Presentation element (4.2): the views available for a concept type are declared, not coded.

**Migration.** Each step ships on its own.

1. Add the address parser and the view registry. Register today's views as built-ins that call the current functions. No behavior change.
2. Move the `roles:` and `notes:` special cases and the pseudo-path rendering into registered views.
3. Turn NavigationService's dynamic sources into providers.
4. Add `activate(api)`. An adapter keeps the existing contracts working while modules move over one at a time.
5. Add declarative views and query nodes.
6. Add project-supplied code views in the sandbox.

**Accepted when** (steps 1 to 4, WB-33):

- A table of addresses and their expected views passes.
- A new artifact type is added by registering a view and a content type, with no change to `loadFile`, `app.js` or NavigationService.
- The existing browser tests pass unchanged.
- A registered view that is never opened is never loaded.
- One manifest per family (3.1.2) replaces both plugin lists, and each family has a switch that turns it off on the server and the client.
- The import-scanning test for the boundary rules in 3.1.2 passes.

## 6. Visual Modeling

Workbench should support two complementary visual modeling technologies: Mermaid and Excalidraw.

### 6.1 Mermaid diagramming

Mermaid is already supported by Workbench.

Enhance it into an integrated text-based diagramming environment.

Supported diagram types should include:

- Entity relationship diagrams.
- Sequence and interaction diagrams.
- Class diagrams.
- State diagrams.
- Flowcharts.
- Component and architecture diagrams.
- Timelines.
- Gantt charts.
- Mind maps.

**Enhancements:**

- Split-screen Mermaid source editor and live preview.
- Diagram creation templates.
- Syntax validation and error reporting.
- Zoom and navigation.
- Full-screen diagram view.
- SVG and PNG export.
- Links from diagram elements to repository artifacts.
- AI-assisted diagram creation and modification.
- Generation from existing structured specifications where appropriate.

For example, an entity relationship diagram may be generated from existing entity definitions.

Generated diagrams should not create a second authoritative definition of relationships.

Mermaid remains the preferred format for structured, text-based diagrams because it supports AI generation, Git versioning and readable differences.

### 6.2 Whiteboards

Introduce an embeddable whiteboard editor. Excalidraw is the leading candidate; section 6.5 assesses the alternatives, and the WB-19 spike confirms the choice.

Whiteboards are another artifact type managed by Workbench.

Initial capabilities:

- Infinite canvas.
- Shapes and connectors.
- Text and sticky notes.
- Freehand drawing.
- Images.
- Grouping.
- Undo and redo.
- Zoom and navigation.
- Read-only presentation.
- SVG and PNG export.

Whiteboards are stored in the repository as the tool's native file (`.excalidraw` JSON for Excalidraw) with a companion SVG, using the existing document storage and version-control principles.

### 6.3 Knowledge-aware whiteboards

Extend whiteboard objects to support references to actual repository artifacts.

Users should be able to:

- Drag existing Concepts onto a whiteboard.
- Link objects to documents and specifications.
- Open the referenced artifact.
- Create visual arrangements of existing knowledge.
- Annotate whiteboard objects.
- Generate diagrams or specifications from whiteboard content through AI.

The whiteboard is an exploratory representation of knowledge. Unless explicitly promoted into formal specifications, its contents remain informal.

### 6.4 Mermaid and whiteboard integration

Mermaid and Excalidraw serve different purposes.

| Capability | Mermaid | Excalidraw |
|---|---|---|
| Authoring | Text | Visual |
| Layout | Automatic | Manual |
| Formal modeling | Primary use | Exploratory |
| Brainstorming | Limited | Primary use |
| AI generation | Direct | Through structured drawing data |
| Git differences | Text-based | Structured JSON |

Both should use the common artifact architecture.

### 6.5 Whiteboard tool: alternatives and impact

This section assesses the tool behind WB-19 to WB-21. Where 6.2 to 6.4 say "Excalidraw", read "the whiteboard tool selected here".

**What the current Workbench imposes** (checked against the source tree at tools 0.4.0):

- The client is static ES modules with no bundler. Third-party libraries are vendored as prebuilt files (`vendor/mermaid.min.js`, `vendor/cytoscape.min.js`). The tools package has three runtime dependencies.
- The server already isolates untrusted content: images and SVG are served with `content-security-policy: sandbox`, application pages with a sandboxed policy, and the client has an iframe host (`views/app-host.js`).
- File serving uses an extension-to-content-type map and an image-extension list in `FileService.ts`. A new artifact type needs entries there, and a view registered through the view registry (5.9).
- Annotations anchor to the rendered document DOM. A canvas has no text DOM to anchor to, so whiteboard annotations anchor to element identifiers (7.2).
- Nothing in the Workbench source refers to any drawing tool today.
- The project is MIT-licensed and meant to be used by others (section 2). A dependency whose license restricts production use by those users is a blocker, not a cost.

**Candidates**

| Tool | License | How it integrates | File format | Assessment |
|---|---|---|---|---|
| Excalidraw | MIT (not confirmed in this research) | React component. The official package needs React and ReactDOM. A one-time build produces a vendorable bundle. A third-party React-free wrapper exists; its provenance is unchecked. | `.excalidraw` JSON; SVG and PNG exports can embed the scene | Preferred for exploratory whiteboards |
| draw.io (diagrams.net) | Apache-2.0 (not confirmed in this research) | iframe and `postMessage`; no React and no bundle step. The official documentation says embed mode is supported only on the hosted `embed.diagrams.net`, so offline use means self-hosting the web app. | `.drawio` XML; `.drawio.svg` and `.drawio.png` carry the XML | Alternative when formal notation is wanted |
| tldraw | From version 4, production use needs a license key; the watermark stays unless a commercial license is bought; the editor stops rendering in production without a key | React SDK | JSON store | Ruled out: conflicts with an MIT project that others deploy |
| maxGraph | Apache-2.0 | TypeScript library; needs bundling. A library, not an editor: toolbars, palettes and file handling would be ours. | mxGraph XML | Not for whiteboards. Consider only for programmatic, read-only diagrams. |
| Mermaid only | MIT (already vendored) | Already integrated | Text | Adds nothing for freeform work |
| JointJS, React Flow, AntV X6 | Not assessed | Node-and-edge libraries | Varies | Same build-it-ourselves problem as maxGraph; conflicts with the out-of-scope item on a proprietary drawing engine |

**Impact by area**

| Area | Excalidraw | draw.io |
|---|---|---|
| Client integration | Prebuilt bundle in a sandboxed iframe; React stays inside the iframe | iframe only; ship the draw.io web app beside the client |
| Footprint | Multi-megabyte bundle (not measured); lazy-loaded | Large static application tree (not measured); lazy-loaded |
| Offline use | Yes, once vendored | Only if self-hosted |
| Git diffs | JSON with per-element seeds, versions and timestamps, so edits are noisy; embedded images become base64 and inflate files | XML, compressed by default so opaque unless uncompressed output is configured; `.drawio.svg` is one large line |
| Markdown and publishing (section 9) | Needs a companion `.excalidraw.svg` for display without the editor | `.drawio.svg` displays in any image tag and stays editable: the best fit |
| AI generation (section 13) | Verbose JSON; a simplified element format exists (to verify); less direct than Mermaid | mxGraph XML is writable by a model but verbose |
| Artifact links (6.3) | Elements support links and custom data; drag from the tree into the iframe needs a message bridge | Cells carry attributes and links; the same bridge |
| Annotations | Element identifiers are stable, so annotations anchor to them | Cell identifiers, same approach |
| Security | Sandboxed iframe; sanitize link targets read from repository files | The same |
| Character | Hand-drawn, quick, brainstorming | Formal shape libraries: UML, flowchart, cloud |
| Browser tests | Playwright frame locators; needs fixtures | The same |

**Recommendation**

1. Rule out tldraw on license.
2. Choose between Excalidraw and draw.io by the primary use. Section 6.3 defines whiteboards as exploratory and leaves formal modeling to Mermaid, so Excalidraw fits. If users need formal notations Mermaid cannot draw, add draw.io for those, or choose it instead.
3. Whichever tool is chosen:
   - Isolate it in a sandboxed iframe, using the pattern the server and client already have.
   - Vendor a prebuilt, pinned bundle like `mermaid.min.js`, and load it only when a whiteboard opens, so a project that never opens one pays nothing.
   - Store the tool's native file plus a companion SVG. Markdown embedding, published output (section 9) and previews use the SVG and never need the editor.
   - Add whiteboards as an artifact type through the normal pipeline: content-type entries, a Concept type, and a view contributed to the registry (5.9). No changes to the shell in `app.js`.
   - Define the iframe boundary as a small message contract (open artifact, insert reference, get scene, set scene), designed once for WB-20.
   - Save through the existing version-checked save. Whiteboard conflicts offer keep-mine or keep-theirs only; structured merging of scenes is not attempted.

**Effect on the rest of the plan**

- WB-19 depends on the spike below, so the spike is step 0 of Phase 1.
- WB-20 depends on the message contract.
- Section 9 publishes whiteboards from the companion SVG.
- Real-time editing stays deferred (12.4).
- The out-of-scope items in section 18 are unaffected.

**Spike (WB-19), accepted when:**

1. A prebuilt, pinned bundle is vendored and the editor opens with no network access.
2. A whiteboard is opened, edited and saved through the version-checked save.
3. A companion SVG is written on save and displays in a Markdown document.
4. Bundle size and the size of the diff for a typical edit are measured and recorded.
5. A browser test opens and saves a whiteboard.
6. The whiteboard is added through the view registry with no change to the shell.

**Not verified in this research:** the Excalidraw and draw.io licenses (stated from general knowledge); the provenance of the React-free Excalidraw wrapper; the bundle and install sizes; whether the simplified Excalidraw element format covers what AI generation needs. Sources consulted: [tldraw license key](https://tldraw.dev/sdk-features/license-key), [draw.io embed mode](https://www.drawio.com/docs/reference/embed-mode/), [Excalidraw package](https://npmjs.com/package/@excalidraw/excalidraw), [maxGraph](https://github.com/maxGraph/maxGraph).


## 7. Annotation and Feedback Management

### 7.1 Existing capabilities

Workbench already supports:

- Document annotations.
- Page-element annotations.
- Selected-text annotations.
- Suggested insertions, deletions and replacements.
- In-place Suggest mode.
- Running application annotations.
- Screenshots.
- Open and closed annotations.
- Project-wide annotation lists.
- Navigation to annotated content.

The existing implementation should be retained and extended.

### 7.2 Reliable annotation anchoring

Current DOM-position-based selectors can become unreliable when documents change.

Improve anchoring through:

- Stable element identifiers.
- Artifact identity.
- Section headings.
- Selected text.
- Surrounding text.
- Source document version.
- Document-wide matching when content moves.

Distinguish attached, detached and ambiguous annotations.

Allow manual reattachment without losing the original annotation.

### 7.3 Discussion

Extend annotations to support:

- Author identity.
- Replies.
- Human and AI responses.
- Discussion history.
- Optional mentions.
- Related annotations.
- Review association.

Do not overwrite the original feedback when responding.

### 7.4 Resolution evidence

When a person or AI agent addresses an annotation, record:

- Resolution explanation.
- Resolution outcome.
- Actor.
- Date.
- Modified artifacts.
- Relevant Git commit.
- Supporting verification evidence.

Distinguish between implemented, clarified, rejected, deferred and superseded feedback.

Closing an annotation does not necessarily mean its requested change was implemented or verified.

### 7.5 Annotation lifecycle

Provide a configurable lifecycle.

An example:

```text
Open
  |
Assigned
  |
In Progress
  |
Addressed
  |
Resolved
```

Alternative outcomes may include clarification required, rejected or deferred.

Simple projects may continue using an Open/Resolved lifecycle.

The project determines whether resolution requires acceptance by the original reviewer.

State and outcome are separate. The state says where the annotation is in the process; the outcome says how it ended. A Resolved annotation always has an outcome.

| Outcome | Reaches Resolved through | Required evidence |
|---|---|---|
| Implemented | Addressed | Modified artifacts, commit, verification where required |
| Clarified | Addressed | Explanation |
| Rejected | Directly from Open or Assigned | Reason |
| Deferred | Directly from Open or Assigned | Reason, and a linked work record where the project uses them |
| Superseded | Directly from any open state | Reference to the annotation or change that replaces it |

### 7.6 Additional annotation improvements

- Support annotation filtering by status, author, assignee and review.
- Improve support for overlapping annotations.
- Consider multi-paragraph selections.
- Protect concurrent updates to the same annotation.
- Provide links directly to individual annotations.

### 7.7 Migration of existing annotations

Annotations already in a project keep working. The change is additive:

- An existing Open or Closed annotation maps to Open or Resolved. A closed annotation gets the outcome `unspecified`, a legacy value never offered for new closures.
- Existing selectors stay as the original anchor. The new anchor fields (artifact identity, heading, selected and surrounding text, source revision) are added when an annotation is next opened or saved, not by a bulk rewrite.
- An annotation whose anchor cannot be matched again is shown as detached. It is never hidden or deleted.
- Each record carries a format version, so later changes migrate the same way.

## 8. Review Management

### 8.1 Existing capabilities

Workbench already provides named review sessions with:

- Defined scope.
- Baseline and target revisions.
- Changed-file identification.
- Per-document assessments.
- Review comments.
- Progress tracking.
- Findings export.
- Review completion and reopening.

These capabilities should remain the foundation.

### 8.2 Review enhancement

Extend the existing Review Concept with:

- Review owner.
- Assigned reviewers.
- Review purpose.
- Review criteria.
- Target revision.
- Required approvals.
- Associated annotations and findings.
- Due dates.
- Review history.
- Approval evidence.

### 8.3 Configurable review workflow

Example:

```text
Draft
  |
Requested
  |
Under Review
  |
Approved
  |
Completed
```

The transitions beside the main path are:

| From | To | When |
|---|---|---|
| Under Review | Changes Required | A reviewer finds blocking issues |
| Changes Required | Changes Addressed | The owner records resolution evidence (7.4) |
| Changes Addressed | Under Review | The new revision is re-reviewed; the target revision is updated (8.4) |
| Approved | Under Review | The approved revision has been superseded (8.4) |

Different projects may configure different workflows.

Examples:

- Informal single-reviewer assessment.
- Business requirements approval.
- Architecture review.
- Multiple independent reviewers.
- Release readiness assessment.

A review may optionally prevent further progression when the applicable method or project policy requires approval.

Review should not become a mandatory engineering gate for every project.

### 8.4 Review revisions

An approval must identify the revision that was reviewed.

Subsequent changes should indicate that previous approval may no longer apply.

A review of the working tree may be provisional until the reviewed content is committed and identified.

## 9. Publishing Management

Introduce Publication as a formal Concept.

Publishing is the controlled process of making a specific version of knowledge available to an intended audience.

### 9.1 Publication properties

- Title.
- Description.
- Scope.
- Source revision.
- Publication version.
- Audience.
- Destination.
- Output format.
- Required reviews.
- Publication date.
- Publisher.
- Status.
- Publication history.

### 9.2 Publishing workflow

Example:

```text
Draft
  |
Prepared
  |
Awaiting Approval
  |
Approved
  |
Published
  |
Superseded / Withdrawn
```

Simpler projects may allow immediate publication.

### 9.3 Publishing rules

Configurable rules may require:

- A specific Git commit.
- Approved reviews.
- Resolution of blocking annotations.
- Successful verification.
- Required documentation.
- Authorization to publish.

### 9.4 Publication output

Initially support:

- Selected document publication.
- Publication of a document collection.
- Project documentation publication.
- Static HTML sites.
- PDF or printable documents where appropriate.
- Published diagrams and whiteboards.
- Publication manifests.

Published output must identify its source revision.

Private annotations, development notes, credentials, unpublished artifacts and other restricted information must be excluded by default.

A publication must not automatically change when the working repository changes.

## 10. Unified Work Management

Review, Annotation and Publication are separate Concepts, but should share common Work Management services.

Do not develop three independent work-management systems.

### 10.1 Common work properties

Where applicable, the three Concepts share:

- Identity.
- Title.
- Type.
- Description.
- Target.
- Originator.
- Owner.
- Assignee.
- State.
- Priority.
- Applicable lifecycle.
- Related work.
- Due date.
- History.
- Resolution or outcome.

Each Concept retains its specialized information.

Shared properties and services do not require all work records to use an identical storage structure.

### 10.2 Work view

Provide one unified Work area with specialized views.

```text
Work
 |
 +-- Overview
 +-- My Work
 +-- Engineering Work
 +-- Reviews
 +-- Annotations
 +-- Publications
 +-- Activity
 +-- History
```

The unified view answers what needs attention across the project.

Specialized views provide functionality appropriate to each work type.

| View | Purpose |
|---|---|
| My Work | Assigned activities and required actions |
| Engineering Work | Goals, targets, progress, questions and findings |
| Reviews | Scope, progress, assessment and approvals |
| Annotations | Feedback, discussions and resolutions |
| Publications | Versions, approvals and publication history |
| Activity | Significant work events |
| History | Completed work and outcomes |

Engineering Work is not a Workbench-owned Concept. It is the set of work records defined by the MDE method, for example goals, targets, questions and findings; the names are confirmed against the method when the view is built. The Work view reads them in place and the method owns their definitions. A project that does not use the MDE method has none, and the view is hidden.

The existing document-level review and annotation interfaces remain available.

The Work view aggregates the existing records rather than copying them into another task database.

### 10.3 Integration between work types

The three work types have optional relationships.

Example:

1. Create a review of requirements.
2. Reviewers create annotations.
3. Annotations are assigned to an AI agent or engineer.
4. Changes are implemented.
5. Resolution evidence is recorded.
6. Reviewers accept the changes.
7. The revised requirements are approved.
8. A publication is prepared.
9. Publication rules evaluate the approval and annotation status.
10. The approved revision is published.

These dependencies are configurable.

A user can:

- Create annotations independently of reviews.
- Conduct reviews without publishing.
- Publish without reviews when permitted.
- Initiate reviews from annotation findings.
- Initiate new work from published content.

## 11. Workflow Architecture

Distinguish Actions, Rules, Lifecycles and Workflows.

| Mechanism | Responsibility |
|---|---|
| Action | Performs an operation on a Concept instance |
| Rule | Determines what is permitted or required |
| Lifecycle | Manages the state of a Concept instance |
| Workflow | Coordinates activities across people, agents and Concepts |

### 11.1 Native lifecycle service

Provide a lightweight native lifecycle implementation for simple work.

It should support:

- States.
- Transitions.
- Actions.
- Conditions.
- Authorization.
- Assignment.
- Transition history.
- Lifecycle events.

Do not require BPMN for simple state transitions.

### 11.2 Optional OmniWorkflow integration

For complex work coordination, support integration with OWF.

Examples include:

- Parallel reviews.
- Multiple approval levels.
- Escalations.
- Timers and deadlines.
- Automated verification.
- Publication approvals.
- Coordination between people and AI agents.

Workbench owns the Review, Annotation and Publication records.

OWF owns its workflow instances and engine-managed tasks.

Each workflow instance references the relevant Workbench record.

Workflow tasks are projected into the appropriate Workbench work views without duplicating task ownership.

Integration should use a defined service contract, preserving the independence of both products.

## 12. Collaboration and Governance

### 12.1 Workbench identity and permissions

Distinguish Workbench users from the simulated application users and roles already supported.

Initial capabilities:

- Reader.
- Reviewer.
- Editor.
- Administrator.
- Publisher, where needed.

Support three deployment modes:

- Local trusted workspace.
- Authenticated shared workspace.
- Public read-only publication.

Authorization applies to documents, actions, annotations, reviews, publications, search, AI access and workflow operations.

Initially use project-level permissions rather than complex individual-document access-control hierarchies.

### 12.2 Artifact ownership

Optionally associate an artifact with:

- Owner.
- Responsible team.
- Review date.
- Review policy.
- Lifecycle state.

Distinguish artifact lifecycle, Git status and review approval status.

### 12.3 Notifications and subscriptions

Begin with a common in-application Activity view.

Significant events include:

- Work assigned.
- Review requested.
- Annotation received.
- Clarification requested.
- Annotation addressed.
- Review approved.
- Publication completed.
- Work overdue.

Later support:

- Artifact subscriptions.
- Project subscriptions.
- Mentions.
- Email notifications.
- Webhook notifications.

Notifications should originate from common events, not independent implementations in each Concept.

### 12.4 Concurrent editing

Retain the existing version-checked document saving mechanism.

Enhance conflict handling through:

- Local draft preservation.
- Base/current/local comparison.
- Explicit reconciliation.
- Safe reapplication of changes.
- Per-record version checking where needed.

Real-time simultaneous document and whiteboard editing is deferred until there is demonstrated demand.

### 12.5 Record storage and identity

**Storage.** Reviews, annotations, publications and their histories are repository files, in line with the principle that Git is authoritative.

- One file per record, so work on different records never conflicts.
- A record's history (transitions, replies, resolution entries) is appended to the record and never rewritten. Concurrent additions then merge as additions, and the version check (12.4) catches conflicting edits to the same record.
- Workbench writes to the working tree and does not commit on its own. Committing is an explicit act of a person or agent. A record names the revision it applies to; one made against an uncommitted tree is provisional (8.4).
- The Activity view is derived from record histories and Git history, so it is rebuildable like other derived data. The Event Service delivers events for notifications; it is not a second store of record.
- The format of the existing annotation and review files is the starting point. WB-02 and WB-03 confirm it before any format change.

**Identity.** Every write to a record carries an actor: a person, an AI agent or the system.

- The identity contract arrives with the Lifecycle Service in Phase 2: the server resolves the actor, and the page cannot supply it. Authentication arrives with shared deployment in Phase 4.
- In the local trusted workspace the actor is the configured local user and is recorded as asserted, not authenticated. Approvals made that way are labelled so. A publication rule may require authenticated approvals, which blocks that rule until shared deployment exists.
- An AI agent is an actor in its own right, with its own identity and permissions. It is never recorded as the user who started it.

## 13. AI Integration

AI should operate as a participant in the same knowledge and work environment.

Enhancements include:

- Full-text knowledge retrieval.
- Answers grounded in identifiable repository artifacts.
- Access to Concept definitions and relationships.
- Understanding of available actions and applicable rules.
- Review assistance.
- Annotation responses.
- Resolution evidence.
- Mermaid diagram generation.
- Whiteboard interpretation.
- Specification generation from exploratory drawings.
- Impact analysis.
- Publication preparation.
- Verification assistance.

AI must invoke registered actions through the same authorization and business-rule mechanisms as human users.

Distinguish clearly between an AI recommendation, a proposed change, an implemented change and a verified change.

## 14. Common Workbench Services

The proposed architecture introduces or extends the following services.

| Service | Responsibility |
|---|---|
| Concept Service | Concept discovery and metadata |
| Document Service | Reading, editing and creating artifacts |
| Search Service | Full-text and cross-project discovery |
| Relationship Service | References, backlinks and graphs |
| Version Service | Git history and revision comparison |
| Presentation Service | View registry, viewers, editors and model-driven presentation (5.9) |
| Navigation Service | Navigators and navigation node providers (5.9) |
| Action Service | Discovery and execution of Concept actions |
| Rule Service | Registered business-rule evaluation |
| Lifecycle Service | State transitions and history |
| Work Service | Aggregated work views and assignments |
| Workflow Adapter | Optional OWF integration |
| Annotation Service | Contextual feedback and resolution |
| Review Service | Scoped assessment and approval |
| Publishing Service | Reproducible publication |
| Authorization Service | Identity and permissions |
| Event Service | Significant work and knowledge events |
| Notification Service | Subscriptions and notifications |
| AI Service | AI-assisted knowledge and engineering operations |

Several of these services already exist in Workbench. The names represent architectural responsibilities rather than a requirement to create a new class or subsystem for each.

## 15. Consolidated Enhancement Backlog

Priority says how important an enhancement is. Phase says when it is delivered (section 16). A Priority 1 item in a later phase is foundational to that phase, not immediate.

- Priority 1: foundational, or needed immediately.
- Priority 2: subsequent.
- Priority 3: optional or advanced.

Tier says where the enhancement lives (section 3.1): **Core** is part of the thin Workbench core; **Plugin** is an optional module on the existing plugin contracts. Tier is a proposal.

| ID | Enhancement | Priority | Phase | Tier |
|---|---|---|---|---|
| WB-01 | Rich Markdown editing and draft preservation | 1 | 1 | Core |
| WB-02 | Reliable annotation anchoring and reattachment | 1 | 1 | Plugin |
| WB-03 | Annotation resolution evidence | 1 | 1 | Plugin |
| WB-04 | Annotation discussions and review association | 2 | 3 | Plugin |
| WB-05 | Full-text search | 1 | 1 | Core |
| WB-06 | Cross-project search | 2 | 4 | Plugin |
| WB-07 | Reference and metadata consistency | 1 | 1 | Core |
| WB-08 | Enhanced relationship graph exploration | 2 | 3 | Plugin |
| WB-09 | Interactive Git history and comparison | 1 | 1 | Core |
| WB-10 | Navigation improvements | 2 | 1 | Core |
| WB-11 | Workbench identity and permissions | 1 | 2 (identity contract), 4 (authentication) | Core |
| WB-12 | Artifact ownership and review status | 2 | 3 | Plugin |
| WB-13 | Activity, subscriptions and notifications | 2 | 4 | Plugin |
| WB-14 | Concurrent-edit conflict reconciliation | 1 | 1 | Core |
| WB-15 | Method-driven artifact creation and templates | 1 | 1 | Core |
| WB-16 | Reproducible publishing | 2 | 4 | Plugin |
| WB-17 | Grounded AI assistance | 2 | 4 | Plugin |
| WB-18 | Integrated Mermaid editor | 1 | 1 | Plugin |
| WB-19 | Whiteboard integration (tool chosen in 6.5) | 1 | 1 | Plugin |
| WB-20 | Artifact-aware whiteboards | 2 | 4 | Plugin |
| WB-21 | AI-assisted visual modeling | 2 | 4 | Plugin |
| WB-22 | Executable metamodel extensions | 1 | 2 | Core |
| WB-23 | Generic Action Service | 1 | 2 | Core |
| WB-24 | Generic business-rule evaluation | 1 | 2 | Core |
| WB-25 | Generic lifecycle management | 1 | 2 | Core |
| WB-26 | Unified Work view | 1 | 3 | Plugin |
| WB-27 | Configurable review lifecycle | 2 | 3 | Plugin |
| WB-28 | Configurable annotation lifecycle | 2 | 3 | Plugin |
| WB-29 | Publication Concept and lifecycle | 2 | 3 | Plugin |
| WB-30 | Configurable work dependencies | 2 | 3 | Plugin |
| WB-31 | Optional OWF workflow integration | 3 | 5 | Plugin |
| WB-32 | Advanced real-time collaboration | 3 | 5 | Plugin |
| WB-33 | View registry, addresses and navigation providers (5.9, steps 1 to 4) | 1 | 1 | Core |
| WB-34 | Declarative views, query nodes and project code views (5.9, steps 5 and 6) | 2 | 3 | Core |

### 15.1 Phase 1 acceptance outline

Each Phase 1 item needs acceptance criteria before work starts (section 17). These are the first-line criteria; each is refined into verification scenarios when the item is taken up. Sizing is not part of this document: estimate Phase 1 after step 0 of section 16.

| ID | Accepted when |
|---|---|
| WB-01 | A draft survives a reload. Leaving with unsaved changes warns. Saving over a changed file is refused, as now, and leads to WB-14. |
| WB-02 | When a heading is renamed or a paragraph moves, each annotation is attached, detached or ambiguous as defined in 7.2, never silently lost. Manual reattachment keeps the original anchor. |
| WB-03 | An annotation cannot be closed without an outcome. The evidence fields in 7.4 are recorded. |
| WB-05 | A phrase found only in a document body returns that document, highlights the match and opens at its section. Editing or deleting the file updates results without a manual rebuild. Deleting the index and restarting rebuilds it with the same results. Excluded files never appear. |
| WB-07 | Broken links are reported. A tag view and the artifact's Details show the same references for the same artifact. |
| WB-09 | Any two revisions, or the working tree and a commit, can be opened and compared. Restoring creates a working-tree change and no commit. |
| WB-10 | Breadcrumbs, favorites and recently visited artifacts work and survive a reload. |
| WB-14 | On a save conflict the user sees base, current and local content and can reapply. Nothing is overwritten silently and the local draft is kept. |
| WB-15 | Creating an artifact of a method-defined type offers its template, location, name and required properties, and refuses an invalid result. |
| WB-33 | The acceptance list in 5.9. |
| WB-18 | Editing Mermaid source updates the preview. A syntax error is shown with its location. SVG export works. |
| WB-19 | The spike criteria in 6.5 are met. |

## 16. Recommended Implementation Sequence

Priority and tier are in section 15. Phase is the order of delivery.

### Phase 1 — Knowledge and Visual Modeling

Deliver immediate improvements without introducing new Workbench services. Two third-party dependencies are accepted, each behind its own isolation rules: the search index (5.2) and the whiteboard tool (6.5).

Step 0: re-verify the "Existing" statements in sections 5 to 8 against the current source tree (section 20), and settle the whiteboard tool with the WB-19 spike (6.5).

Step 1: the view registry, addresses and navigation providers (WB-33, 5.9). Navigation improvements, the Mermaid editor and the whiteboard are then added through it instead of as further special cases.

- Full-text search (WB-05).
- Interactive Git history (WB-09).
- Improved Markdown editing and draft preservation (WB-01).
- Concurrent-edit conflict reconciliation (WB-14).
- Method-driven artifact creation (WB-15).
- Navigation improvements (WB-10).
- Reliable annotation anchoring (WB-02).
- Resolution evidence (WB-03).
- Relationship and metadata improvements (WB-07).
- Mermaid editor (WB-18).
- Basic whiteboard integration (WB-19).

### Phase 2 — Executable Metamodel

Introduce the common behavioral infrastructure.

- Concept action definitions (WB-22, WB-23).
- Action execution (WB-23).
- Registered business rules (WB-24).
- Lifecycle definitions and execution (WB-25).
- Common events.
- Identity contract: an actor on every record write (WB-11, 12.5).
- Authorization contracts.
- Generic presentation of applicable actions.

### Phase 3 — Integrated Work Management

Apply the executable metamodel to the three initial Work Concepts.

- Unified Work view (WB-26).
- Enhanced Review Concept (WB-27).
- Enhanced Annotation Concept (WB-28).
- Publication Concept (WB-29).
- Configurable lifecycles.
- Assignment and ownership (WB-12).
- Discussion (WB-04).
- Work relationships (WB-30).
- Activity history.
- Relationship graph exploration (WB-08).
- Declarative views, query nodes and project code views (WB-34).

### Phase 4 — Shared Knowledge Workspace

Deliver collaboration and knowledge distribution.

- Authenticated shared access (WB-11).
- Cross-project search (WB-06).
- Reproducible publishing (WB-16).
- Notifications and subscriptions (WB-13).
- Knowledge-aware whiteboards (WB-20).
- Grounded AI assistance (WB-17, WB-21).

Shared-user authorization must be implemented before exposing shared or private project functionality externally.

### Phase 5 — Advanced Workflow and Collaboration

Introduce advanced capabilities only where justified.

- OWF integration (WB-31).
- Parallel approvals.
- Escalation.
- Automated publishing workflows.
- Advanced AI participation.
- Real-time collaborative editing (WB-32).

## 17. Implementation Guidelines

Every enhancement should:

1. Review and reuse the existing implementation.
2. Identify the owning Concept and service.
3. Define the requirement and expected behavior.
4. Preserve backward compatibility where practical.
5. Define acceptance criteria and verification scenarios.
6. Implement the necessary changes.
7. Execute relevant unit, API and browser tests.
8. Update the Workbench and metamodel documentation.

Avoid creating separate mechanisms for capabilities that should be generic.

## 18. Out of Scope

The following are not immediate objectives:

- Developing a proprietary drawing engine.
- Replacing Git.
- Developing a proprietary knowledge database.
- Reimplementing Confluence or Jira.
- Building a custom BPMN workflow engine.
- Introducing a declarative business-rule programming language.
- Requiring real-time collaboration.
- Requiring OWF for ordinary Workbench operations.
- Replacing existing annotation, review or relationship services unnecessarily.

## 19. Product Positioning

MDE Workbench should be positioned as:

**An AI-native, Git-backed, model-driven workspace for knowledge, visual modeling, work management and engineering.**

Its primary differentiator is the combination of:

- Extensible metamodel.
- Structured knowledge.
- Executable actions and rules.
- Configurable lifecycles and workflows.
- Visual modeling.
- Human and AI collaboration.
- Git-based version control.
- Engineering traceability.
- Executable verification and evidence.

The metamodel is the foundation. MDE engineering, knowledge management and work management are applications of that foundation.

## 20. Assessment Basis

This enhancement plan incorporates the source-code assessment of `AI-MDE/mde`, main branch, commit `c629df298162467676e6d293824d8bc497adb738`, together with subsequent architectural discussions.

The earlier assessment involved source-code and test inspection, not execution of the test suite.

That commit is out of date. The Workbench has changed since (tools 0.4.0 at this revision). The "Existing" statements in sections 5 to 8 come from the earlier assessment and have not been re-verified against the current tree; doing so is step 0 of Phase 1. The statements in sections 5.9 and 6.5 about how the client, navigation and file serving work were checked against the tree at this revision.

The executable metamodel, generic lifecycle infrastructure, whiteboard integration and publishing workflows are proposed enhancements, not claims about currently implemented functionality.

The implementation priorities and phase boundaries are recommendations subject to further technical assessment and approval.