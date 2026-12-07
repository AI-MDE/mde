# Workbench Feature List

## Purpose and boundary

The Workbench is a generic, model-aware knowledge engineering environment. It supports structured artifacts, their relationships, collaborative work, and extensibility through a meta-model. MDE is one application of the Workbench, not the definition of its core.

This catalog describes both existing and intended capabilities. Status indicates the evidence available at the time of this inventory (2026-12-07), not a certification that a feature works in every configuration.

- **Present**: supported by existing documentation or implementation inventory.
- **Partial**: some functionality exists; the full feature scope is not verified or not established.
- **Proposed**: intended capability; implementation not established.

## Core Workbench features

### WB-01 — OKF and meta-model support
**Status:** Partial

- Represent artifacts as concepts with types, properties, relationships and containment.
- Recognize known objects and resolve semantic references between artifacts.
- Support configurable concept types and type-specific metadata.
- Validate artifacts against the applicable meta-model, when supplied.
- Associate views, actions and rules with concept types.
- Support OKF-compatible knowledge representation without requiring the MDE-specific meta-model.

### WB-02 — Viewing and navigation
**Status:** Present

- Explore a hierarchical knowledge tree, browse files, search, filter by types and tags.
- Render Markdown, SVG, JSON and diagrams, including Mermaid.
- Navigate semantic references and relationship graphs.
- Show artifact details, page/concept table of contents and document tabs.
- Index project knowledge; retain two-phase indexing and watch/index parity as implementation concerns.

### WB-03 — Editing
**Status:** Partial

- Create, modify and delete artifacts according to the applicable permissions and type constraints.
- Edit Markdown and support structured editing where available.
- Preserve artifact identities and references when changing artifacts.
- Distinguish direct edits from proposed edits and annotations.

### WB-04 — Custom and dynamic views
**Status:** Partial

- Define custom folder, concept and concept-type views.
- Derive summaries, tables, diagrams and dashboards from artifacts and metadata.
- Support configurable view selection and rendering.
- Allow applications to contribute specialized views without embedding their business logic in the generic core.

### WB-05 — Actions
**Status:** Partial

- Define actions attached to concept types, with an applicable artifact or selection as context.
- Support workspace-level and artifact-level actions.
- Configure menus and tools; run configured commands with execution safeguards.
- Allow actions to call plugins, external services or AI where appropriate.
- Define applicability, inputs, outputs and required permissions for actions.

### WB-06 — Rules
**Status:** Partial

- Associate validation and behavioural rules with concept types.
- Support artifact conformance checks and cross-artifact consistency checks.
- Define the conditions under which rules apply and expose validation findings.
- Distinguish advisory validation from enforced constraints; enforcement belongs at the appropriate trusted boundary.
- A generic behavioural rule runtime is not established by this inventory.

### WB-07 — Change management
**Status:** Partial

- Track changed artifacts and automatically refresh views as files change.
- View differences, history and changes between revisions or releases.
- Identify affected artifacts through relationships and references (impact analysis).
- Support working-tree changes independently of a specific source-control provider.

### WB-08 — Review
**Status:** Present (structured review); approval workflow is proposed.

- Create scoped reviews of a set of artifacts or changes.
- Navigate review artifacts, record findings, status and notes.
- Annotate artifacts within a review and persist review results.
- Support configurable review criteria and approval steps as an extension.

### WB-09 — Annotation and sharing
**Status:** Partial

- Attach notes to artifacts, document sections, selected text or pages.
- Suggest text replacements, deletions and insertions without modifying the original artifact.
- Attach screenshots to feedback.
- Support discussions, threads, sharing and collaboration; these broader capabilities require verification or implementation.
- Keep feedback separate from the authoritative artifact until accepted.

### WB-10 — Import and export
**Status:** Partial / unverified

- Import knowledge from files and external sources while preserving structure and references where possible.
- Export individual artifacts or selected collections.
- Intended formats include Markdown, JSON, PDF, DOCX and Google Docs.
- Preserve semantics on round-trip import/export where the target format permits.
- Format-specific implementation coverage must be verified.

### WB-11 — Plugins
**Status:** Partial

- Configure and enable optional capabilities.
- Extend views, actions, rules, integrations and storage access through defined extension points.
- Support application-specific extensions without requiring changes to generic Workbench behavior.
- Existing configurable plugins are not evidence of a complete general-purpose plugin SDK.

### WB-12 — Security
**Status:** Partial

- Support full-access and read-only configurations, permitted project roots and folder restrictions.
- Define users, roles and permissions for workspaces, artifacts and actions.
- Enforce access restrictions and command safety at the server or other trusted boundary.
- Separate Workbench access control from authorization in an application it displays or runs.
- General multi-user, artifact-level authorization requires further verification or implementation.

### WB-13 — Git support
**Status:** Partial

- Inspect repository status, changed files, history and differences.
- Work with revisions, branches, commits and synchronization.
- Support comparison between releases.
- Keep Git as a storage/version-control integration rather than a requirement of the generic knowledge model.
- Write operations and remote synchronization coverage must be verified.

### WB-14 — Workspace management
**Status:** Present (local multi-project support); broader storage abstraction is proposed.

- Define workspace/project structure and permitted areas.
- Open and switch among multiple projects within a shared Workbench server.
- Configure project views, tools and navigation.
- Support local filesystem workspaces and a future extensible repository/storage-provider contract.

### WB-15 — AI integration
**Status:** Partial

- Provide context-aware AI assistance using the selected artifact and related knowledge.
- Support different assistance modes, AI activity and feedback.
- Allow AI to propose artifact changes and invoke authorized actions.
- Keep AI-generated proposals separate from authoritative artifacts until accepted.
- Support provider-independent integration as a design objective.

### WB-16 — Workflow support
**Status:** Proposed

- Define configurable workflows for review, approval, publication and feedback resolution.
- Associate workflow instances and work items with artifacts or other workspace targets.
- Show available work, participants, status and history in the Workbench.
- Integrate with a workflow engine through a plugin or service contract rather than implementing a second workflow engine in the core.
- OWF integration is a separate design decision; this catalog does not prescribe its API or implementation.

## MDE-specific extensions

MDE configures and extends the generic Workbench for software engineering. These capabilities are not mandatory for other Workbench applications.

| Extension | Scope |
|---|---|
| MDE project model | Specs, App, Work, Evidence, Method; requirements, architecture and design views |
| Engineering work | Goals, strategies, targets, progress, questions, findings and plan impact |
| MDE verification and evidence | Meta-model and method checks, test coverage, architecture conformance, audit, evidence dashboards and staleness |
| Dynamic application runtime | Live entity data, CRUD, relationships, operations, lifecycle transitions, application role authorization and use-case walkthroughs |
| Application operations | Build, test, start, stop, proxy and launch generated applications and prototypes |
| MDE commands | Start a goal or branch, verify, review and package a release; coverage of individual commands must be verified |
| MDE AI modes | Application end-user and designer assistance using MDE-specific knowledge |

## Architecture principle

The generic Workbench owns knowledge exploration, editing, collaboration, configuration and extension contracts. A meta-model supplies concept types and relationships and may associate views, actions and rules with those types. Applications such as MDE supply domain-specific concepts, tools and runtimes. Storage, AI, workflow and other services should be integrated through replaceable interfaces where practical.

## Maintenance

Use the stable WB identifiers when referring to features in issues, designs and tests. Update this catalog when functionality or scope changes. Record implementation links, tests and known limitations as each feature is verified; do not treat this catalog as proof of implementation.

Related:
- [Workbench documentation](../../../docs/workbench.md)
- [Workbench configuration](workbench.json)
- [Workbench implementation](src/)
- [Workbench tests](test/)
- [MDE operating concepts](../../../docs/operating-concepts.md)

The MDE Method's `method/features/` and `method/optional-features/` catalogs describe engineering concerns and optional application features, not the Workbench's product features.
