# MDE Method Changelog

Changes to the Method (`method/`), newest first. The version is in [VERSION.md](VERSION.md). An application's own copy of the Method carries this file, so after `mde update-app` it shows what changed since the application's previous version.

2026-10-01 — 0.3.2 — Agents are told about the Evidence area.

`mde.json` now locates five areas, adding Evidence (`evidence/`). Bootstrap tells the agent that Evidence is what a reviewer reads instead of the code, to run `mde verify` after changing the application, and to keep the written evidence (guides, architecture review) current. The Method README describes the area. Both Strategies run `mde verify` at the end of a step that changed the application and check the evidence package before release; `strong` stores test reports, screenshots, and coverage under `evidence/` instead of `reports/`. The Test Report concept names the report `mde verify` writes.

2026-10-01 — 0.3.1 — The Method keeps a changelog.

`CHANGELOG.md` records what changed in each Method version, newest first, and travels with the Method into every application.

2026-10-01 — 0.3.0 — The Meta-model is organized by area, Evidence becomes part of the model, and concepts carry their own guidance and checks.

**The Meta-model is a hierarchy.** Type definitions moved from one flat folder into area folders: `requirements/`, `architecture/`, `design/`, `work/`, and `evidence/`. Type ids are unchanged (`type: entity` now resolves to `requirements/entity.md`), so no Specs change. A folder's `README.md` that declares `type: concept-type` defines the folder's type, and ids must be unique across the model. `mde update-app` recognizes the moves, so an application's copy is reorganized rather than duplicated.

**How MDE extends OKF is a written contract.** `metamodel/README.md` states the five additions (models, type definitions, `extends`, directory semantics, profile conventions), each with its status, and declares anything else outside the contract.

**Evidence is part of the model.** A reviewer who does not read the code reads the application's top-level `evidence/` folder. New concepts: Evidence (provenance and freshness), Evidence Package, Test Report, Test Coverage, Code Coverage, Documentation, Architecture Review, and Finding.

**New concepts.** Status, Questions (open questions live in `work/current/questions.md`), Glossary, Business Event, and the diagram kinds, each its own concept in the area that owns it: Use-Case, Use-Case Behavior, Logical Data Model, and State-Transition (Requirements); Architecture (Architecture); Interaction, Physical Data Model, and Navigation (Design). Diagrams live in `docs/diagrams/`; the data models and use-case behavior are Graphviz DOT rendered to SVG, the others Mermaid.

**Concepts carry their own guidance and checks.** Use Case, Business Rule, Role, Capability, Domain, Entity, Questions, Architecture, and Design gained Guidance and Checks sections, and the Page concept gained the Canvas/Panel composition model.

**Strategies.** Both Strategies gain Step control (verify, then commit, at the end of every step), Testing instructions, and Release instructions for `/release`.

**Work layout.** The Current Work is `work/current/README.md` (not `work/current.md`), with `status.md`, `questions.md`, notes, reviews, and logs beside it.

**Version.** The Method has its own version in `VERSION.md`, separate from the tools, and this changelog.
