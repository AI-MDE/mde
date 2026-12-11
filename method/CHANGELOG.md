# MDE Method Changelog

Changes to the Method (`method/`), newest first. The version is in [VERSION.md](VERSION.md). An application's own copy of the Method carries this file, so after `mde update-app` it shows what changed since the application's previous version.

2026-12-11 — 0.7.30 — **Records kept in order.** A page's `sequence` (its file's profile) names the attribute that orders the entity's records: lists and trees in that order, people move records up and down, and in a tree under another parent, Save keeping the order ([mdex pages](features/mdex/pages.md)). From an existing system, an ordering column (`sequence_no`) is that attribute ([Business requirements](targets/requirements/business-requirements.md)). Runtime 0.27.8, pages 0.28.6.

2026-12-11 — 0.7.29 — **Codes with their names.** An enum whose values are codes names each one: `enum(Adpt = Adopted, …)` in the requirements ([Entity](metamodel/requirements/model/entity.md)), `valueNames` in the design ([Capability Design](metamodel/design/model/capability-design.md), the schema too); pages show the name, the code is kept. From an existing system, a code column is such an enum, its names from the source's code tables ([Business requirements](targets/requirements/business-requirements.md)); the sample data holds declared values only ([Prototype](strategy/prototype.md) step 2; tested: `values`). Runtime 0.27.7, pages 0.28.5, tools 0.4.111.

2026-12-11 — 0.7.28 — **A faulty design starts without its faulty parts** ([configuration](features/server/env-contract.md)): `MODEL_ERROR` in `.env`, `leave-out` (the default, but in production) or `stop`; the faults are listed in the log and `/health`, and `mde verify` still fails on them (runtime 0.27.6).

2026-12-11 — 0.7.27 — **Relationships as the source has them; trees as trees.** From an existing system, a foreign key belongs to the entity whose table holds the column (a "reverse view" is no relationship of its own), and a foreign key to its own table is the entity's parent relationship with the [hierarchy](optional-features/data/hierarchy.md) Feature ([Business requirements](targets/requirements/business-requirements.md)). The Prototype's sample data shows what the model means: a tree on at least three levels, no record its own ancestor; placeholder rows from an existing system replaced ([Prototype](strategy/prototype.md) step 2). `mde verify`'s `design-coverage` reports both (tools 0.4.108).

2026-12-11 — 0.7.26 — **Every entity reached, every route prepared** (found on a reverse-engineered application and the OrangeHRM prototype). Requirements drawn from an existing system keep the business's words, take a foreign key as the relationship only, and reach every entity carried over with a use case (reference tables: a *Maintain reference data* use case) ([Business requirements](targets/requirements/business-requirements.md)). On the MDE runtime, use cases are served by How do I… and the entity pages: no wizard or use-case pages on menus ([Use-case wizards](features/ui-design/use-case-wizards.md)). One transition per state it leaves ([Capability Design](metamodel/design/model/capability-design.md)). When the Goal's result changes, the new Strategy's skipped steps are done in order, `mde prepare` first ([bootstrap](bootstrap.md) step 7). `mde verify` reports `design-coverage` (entities no role may read, or no menu leads to; pages nothing draws) and `prepared` (tools 0.4.107).

2026-12-11 — 0.7.25 — **`mde.json` names the notes folder** (`notes`; left out, `<work>/notes`), and the [bootstrap](bootstrap.md) tells the agent to read the user's annotations from it, never another place: `annotations.jsonl` and `page-annotations.jsonl`. The Workbench and the running application read and write the same folder from the same key (tools 0.4.102, runtime 0.27.2), so all three always agree ([Project manifest](README.md#project-manifest), [Annotation](metamodel/work/feedback/annotation.md)). `mde init` writes `"notes": "./work/notes"`. **For an existing application:** nothing to do when its notes are in `work/notes` (the default); otherwise add `notes` to its `mde.json`.

2026-12-11 — 0.7.24 — **The agent finds the user's annotations, and answers them, in every Strategy.** Only Guided told it to read them; a prototype's agent never looked unless told, and `mde review` didn't ask for the answer the Workbench now shows. The [bootstrap](bootstrap.md) reads the open annotations every session and acts on them between steps (new rule 8); [`mde review`](commands/review.md) marks each done with its `destination` and an `answer` for the user; [Streamlined](strategy/prototype.md) says the same. The Workbench's *Send to the agent* (tools 0.4.101) pastes the same request for chosen ones.

2026-12-11 — 0.7.23 — **After an audit, the agent fixes its Findings** ([`mde audit`](commands/audit.md), step 6). The auditor still only judges; the agent that asked for the audit then fixes each Finding the audit opened that needs no decision of the user's (nothing that costs money, reaches outside the project, cannot be undone, contradicts the Goal, or needs business policy no Spec gives), following the report's *fix*, runs `mde verify --current`, marks it Fixed, and asks for one focused re-audit of those Findings by a new auditor. Once: what that re-audit still finds fake, and what needs the user, stays Open for `mde review`. Before, every Finding waited for `mde review`. [Guided](strategy/guided.md#verifying-and-auditing) and [`mde go`](commands/go.md) say the same.

2026-12-11 — 0.7.22 — **One audit of a Target at a time** ([`mde audit`](commands/audit.md); the req-only run started a second audit of the requirements while the first was running, 2.4M input for the same verdict). The auditor marks the Target it is judging with `evidence/audit/<target>.running` and removes it with its report; an `mde audit` that finds the mark (under an hour old) says an audit is under way, and when it started, and doesn't start another.

2026-12-11 — 0.7.21 — **The UI is audited from its screens** ([`mde audit`](commands/audit.md)). On the MDE runtime there is no UI code to read, so the auditor judges the UI design from screenshots of every page of the page catalog, as every role that may see it, taken in its own headless browser (Playwright) against the running application, kept in `evidence/audit/screens/<role>/<page>.png`; each UI verdict names its screenshot, and a page that doesn't load is a finding. The usefulness questions (0.7.20) are judged from them.

2026-12-11 — 0.7.20 — **The UI design is audited for usefulness and fit to the domain**, not only for conformance ([Usefulness and fit to the domain](features/ui-design/usefulness.md)). A new Feature of the UI design Target: each role starts where its work is, pages follow the work rather than the data model, lists show what people decide by, the business's words everywhere, actions only where they're allowed, and the domain's own way of working (its industry pattern). Its six questions join the UI design's audit (`mde audit`), judged from the pages as drawn (their screenshots).

2026-12-11 — 0.7.19 — **Every label people see is the author's** (the insurance prototype showed `SettlementDecision`, `ClaimAssignment` and `RequestFurtherInvestigation`). An entity's front matter now gives what people call it, one and several, beside its identifier: `title: SettlementDecision`, `name: Settlement decision`, `plural: Settlement decisions` ([Entity](metamodel/requirements/model/entity.md#names)); an operation's business name is its bold name in Operations, shown as written. **States are spelled exactly alike** in the States, the Transitions and the enum attribute holding them (insurance spelled them `Under assessment` and `under assessment`, so no transition matched a record). `mde verify`'s Entity model row now reports a missing `name` or `plural`, a name that is the identifier, and states spelled differently, case included ([Entity Feature](features/business-requirements/entity.md)). **For an existing application:** add `name` and `plural` to each entity's front matter, and spell each state the same everywhere.

2026-12-11 — 0.7.18 — **A design or a prototype is no longer held to test scenarios** (the insurance prototype, blocked on F-001, and req-only's design, F-008: the UI design's `use-cases-proven` check wanted a passing test scenario for every use case and rule, which only a build has). The check moves to the **testing** Target ([Operation coverage](features/ui-design/operation-coverage.md)), with a new *Impact on testing*: what a test proves was built. **On the MDE runtime, a build proves its use cases too:** the `mdex` Target's tests Feature now asks for each use case's main flow walked through the API, tagged with the use case and its operations, with the same `use-cases-proven` check ([tests](features/mdex/tests.md)), since that stack takes no testing Target. **And under Streamlined a failing check is a Finding, not a stop** ([Streamlined](strategy/prototype.md)): the work goes on, unless it is a guardrail. **For an existing application:** a Finding about unproven use cases in a design or prototype Goal can be closed as not applicable to it.

2026-12-11 — 0.7.17 — **The architecture links what it relies on** ([Content](features/architecture/content.md)): the architecture preset it was chosen from (`method/architecture/<file>.md` in the application's Method copy), the stack (`method/stacks/<stack>.yaml`), and the framework's guide when the stack has one, never only their names; the audit asks for it. `mde init` writes the first two lines that way (tools 0.4.96). **For an existing application:** link them in `specs/architecture/overview.md` at the next architecture change.

2026-12-11 — 0.7.16 — **The UI definition is one file per page** (runtime 0.27.0). On the MDE runtime, `specs/design/ui.json` holds only the application's `navigation` and `style`; each page the conventions don't give as they are has its own file, `specs/design/pages/<page id>.json`: a profile page's `entity` and `profile` overrides (named after its entity, `employee.json` for Employee), a dashboard or a page of the application's own (`page`), and the layout its designer saved (`layout`, `panels`). A page that needs nothing has no file ([pages](features/mdex/pages.md), [capability design](metamodel/design/model/capability-design.md)). **For an existing application:** move each entry of `ui.json`'s `profiles`, `pages` and `layouts` into its page's file, with `"$schema": "@omnibuilder/runtime/schemas/ui.schema.json#/$defs/pageFile"`, and leave `navigation` and `style` in `ui.json`; `mde verify` reports anything left.

2026-12-10 — 0.7.15 — **An audit is waited for, and its files left alone** (the `req-only` run: two audit agents wrote no report. The first's write was rejected because the main agent changed `work/targets.json` under it, then it was interrupted; the main agent closed the second, mid-run, as "stalled"). [`mde audit`](commands/audit.md): wait for the auditing agent however long it takes, never close or replace one still running; settle `completed` and `mde verify` before starting it, and write no Specs, `work/targets.json` or `evidence/` while it runs; the auditor writes `audited` by reading the file again and changing only that field. **And `mde go` audits as the Goal's Strategy says** ([go](commands/go.md)): Streamlined audits nothing unless the user asks; it used to point at Guided's rules whatever the Strategy, so a Streamlined requirements Goal started an audit.

2026-12-10 — 0.7.14 — **A short brief no longer stops the requirements** (the `req-only` run: from a one-line brief and no reachable industry-patterns catalog, the agent defined nothing and stopped, "blocked on missing business detail"). [Entity](features/business-requirements/entity.md)'s *Nothing invented* now says what the brief names traces to it, with what its words plainly need ("assignment of employees to client projects": an employee, a client, a project, the assignment), and is written in; only details beyond that (an employee number, a policy no word names) become Questions defaulting to *not added*. A new rule: write the smallest model the brief's words need and ask about the rest; requirements with no entity, role or use case are never a Goal's result. A Question's default must be something the work can go on with ([Questions](metamodel/work/progress/questions.md)); an unreachable catalog never stops the requirements ([Industry patterns](features/business-requirements/industry-patterns.md)). **Also: the Prototype Strategy is named Streamlined** (its id stays `prototype`), and **the architectures are renamed:** `mdex-application`, the default, is now the application on the MDE runtime (was `mdex-runtime`), choosing between its two stacks; the contract for any stack is `multi-layered`, *with custom options* (was `mdex-application`). **For an existing application:** its `specs/architecture/overview.md` keeps the name it was created with; an `mdex-application` created before this version is the contract on its chosen stack, unchanged in meaning for it.

2026-12-10 — 0.7.13 — **The framework packages are `@omnibuilder/*`** (were `@ai-mde/*`): `@omnibuilder/runtime`, `@omnibuilder/pages`, `@omnibuilder/auth`, `@omnibuilder/help`, and the CLI `@omnibuilder/mde`, so an application starts with `npx @omnibuilder/mde init <name>`. The stacks, Features and guides name them so. **For an existing application:** its `package.json` and its code import `@ai-mde/...`; change each to `@omnibuilder/...` and run `npm install`, or start it again with `mde init` (runtime 0.25.0, pages 0.26.0, tools 0.4.83).

2026-12-10 — 0.7.12 — **A Goal names its result, and the result decides its Targets and where the work stops** (from the `req` benchmark runs, where a requirements Goal under Prototype went on to build scripts, `npm install`, sample data and pages). A Goal's front matter gains `result`: `requirements`, `design`, `prototype` or `build` ([Results](metamodel/work/progress/goal.md#results); the table the tools read is [`targets/results.json`](targets/results.json)). **New: the Design Goal** — the architecture confirmed and the application and UI designs (API and persistence where the stack has them) from approved requirements, with no code, no `mde prepare` and no sample data ([Guided](strategy/guided.md)). When the result is produced and verified the agent says so, stops, and proposes the next Goal ([bootstrap](bootstrap.md) step 3); a Requirements Goal under Prototype is its first step only ([Prototype](strategy/prototype.md)). With `work/targets.json` empty, the Targets come from the result, not the Strategy, so a requirements Goal never checks a build ([Work Targets](metamodel/work/progress/targets.md)). **Also:** a page link is found through the page set the agent wrote, or the running application's `/meta/ui/catalog`, not `mde pages`, which needs a capability design ([pages](features/mdex/pages.md); `req2`'s F-001). **For an existing application:** its Goal has no result; the agent proposes one and records it once you agree (tools 0.4.82: `mde init` writes `result: requirements` by default).

2026-12-10 — 0.7.11 — **The MDE runtime realizes `annotations`, `messaging` and `sharing`** (runtime 0.24.0, UI framework 0.25.0). Both of its stacks list them: every page has a Share button (a note on the page, an element or the record, a thread others reply to; a message to team members; a share, a message with a link that opens only what the recipient's role allows), and a Messages page with the number unread. An application turns one off in its design catalog (`"features": { "messaging": { "enabled": false } }`); they need logins. A note can be sent to the agent: it lands in `work/notes/page-annotations.jsonl` with `from`, and the agent, marking it done, writes its `answer` there, which comes back to the person as a reply ([Annotation](metamodel/work/feedback/annotation.md), [Guided](strategy/guided.md)).

2026-12-10 — 0.7.10 — **The MDE runtime realizes `hierarchy`** (runtime 0.23.0). Both of its stacks list it among the Features the runtime realizes: a loop is refused, `maxDepth` and `deleteWithChildren` are honoured, and the UI framework draws such records as a tree.

2026-12-10 — 0.7.9 — **A second stack on the MDE runtime: [`mde-runtime-postgres`](stacks/mde-runtime-postgres.yaml).** Its data is in PostgreSQL, relational throughout: one table per entity from the migrations the AI writes (`app/migrations/*.sql`, a new file for each change), and MDX's own data in its `mde_` tables. [`mde-runtime`](stacks/mde-runtime.yaml) keeps JSON files, for a prototype or a demo. [The `mdex-runtime` architecture](architecture/mdex-runtime.md) names both (`stacks:`) and is offered only those; JSON is the default. `mde prepare` takes the persistence from the stack (tools 0.4.80).

2026-12-10 — 0.7.8 — **Every attribute has a business name, written by the author.** An entity's attributes table is `Attribute | Name | Type | Required | Description` ([Entity](metamodel/requirements/model/entity.md)): Attribute is the identifier (`fullName`), Name what people call it (`Full name`), the label on every screen. Nothing derives it. [Entity](features/business-requirements/entity.md) gains the rule, its audit asks whether each Name is the business's word, and `mde verify`'s Entity model row reports a table with no Name column or an attribute with no name. The runtime shows the Name as written (runtime 0.21.2). **An application's existing entities** fail that row until their tables gain a Name column.

2026-12-10 — 0.7.7 — **Nothing invented in the requirements.** [Entity](features/business-requirements/entity.md) gains the rule: every entity, attribute and rule traces to what the user gave (the brief, the inputs, their answers) or to the industry pattern chosen for the domain. One that only seems likely, such as an identifier code like an employee number, isn't written in. It becomes a Question that proposes it, and the default taken is *not added*. The audit asks for it.

2026-12-10 — 0.7.6 — A second architecture preset, **[`mdex-runtime`](architecture/mdex-runtime.md): an application on the MDE runtime**, where the framework is the architecture. It names its stack (`stack: mde-runtime` in its front matter), so choosing it chooses the stack: `mde init` and the Workbench's setup don't ask for one (tools 0.4.78). [`mdex-application`](architecture/overview.md) stays the MDE application contract for an application on any stack, where the builder proposes the architecture and the stack is chosen. [The architecture README](architecture/README.md) says which is which, and that a preset naming a `stack` chooses it.

2026-12-10 — 0.7.5 — **`mde prepare` readies the environment before the build, on the MDE runtime;** the agent builds on it and installs, configures or probes nothing itself.

- **[The bootstrap](bootstrap.md):** *Build on a prepared environment*: run `mde prepare` when the step pages say, and when Status records the project as *Prepared*, don't install, configure, or start-probe the environment; when something in it is wrong, run it again or record a Finding.
- **When:** [Capabilities](strategy/stages/capabilities.md), its skeleton section (on the runtime the skeleton is the starter, readied by `mde prepare` once the architecture is confirmed and the first capability's design is complete); [Prototype](strategy/prototype.md), after its step 2.
- **[The `mdex` Target](targets/app/mdex.md):** a sixth Feature, [A prepared environment](features/mdex/prepared.md): when, what `mde prepare` does, what the agent then doesn't do, and an ask for the audit.
- **`.env` on the runtime is `mde prepare`'s:** `mde init` (tools 0.4.77) writes `.env.example`, and `mde prepare` writes `.env` from it and the design (logins when an entity applies `user-account`).

**What an application on the runtime must do:** nothing at once. At its next design change to persistence, logins or roles (or now, to be prepared), the agent runs `mde prepare`.

2026-12-10 — 0.7.4 — The MDE runtime as it is now, and a Target of its own: **`mdex`**, what a good application on the runtime looks like. On the runtime the application is its design and the framework (the API, persistence, logins, the pages, the tooling, the App Runner); the AI writes the design, Entity Classes only for what the design can't say, the seed, and tests.

- **[The `mdex` Target](targets/app/mdex.md)** (new), compiled from four new Features in `features/mdex/` and the runtime-scripts Feature:
  - [Framework first](features/mdex/framework-first.md): what the application writes and what it never writes;
  - [Entity Classes](features/mdex/entity-classes.md): only a code rule's method, a custom operation, a hook;
  - [Tests](features/mdex/tests.md): through the API, against the running application;
  - [The framework's pages](features/mdex/pages.md): pages of its own only where a profile page can't serve;
  - [Runtime scripts](features/server/app-runtime-scripts.md): the starter's roles, each the App Runner's.

  Its checks: the roles declared, the last `mde:build` and `mde:test` passed. Its asks, for the audit: nothing the framework gives written again, the Entity Classes' scope, the tests' reach, the pages.
- **[The `mde-runtime` stack](stacks/mde-runtime.yaml)** rewritten for the runtime as it is: the starter (`mde init --stack mde-runtime`), the App Runner (`npm start`, `mdex-app`), `@ai-mde/pages`, `/meta`, and the runtime's guide (`docs/building-an-application.md` in the mdex repository). **It is now a stack to build on:** its Targets are business requirements, architecture, application design, UI design, `mdex`, evidence and documentation. `mdex` takes the place of API, persistence, server, web UI, testing and run-app, and of the API and persistence designs, which describe code the framework already is.
- **The Prototype Strategy and the [Prototype](targets/app/prototype.md) Target on the runtime:**
  - the pages are the framework's: step 4 chooses what the conventions leave open (`ui.json`) and pages of the application's own only where needed;
  - the application runs with `npm start`, not in the Workbench's views;
  - the tests go through the API;
  - a prototype on the runtime can become the application itself under Guided.
- **Script roles on the runtime:** `mde:install` `npm install`, `mde:build` `mdex-app build`, `mde:test` `mdex-app test`, `mde:start` `mdex-app start`, `mde:health` `mdex-app status` (`@ai-mde/runtime` 0.21.0's starter writes them). `mde:test` starts nothing: start the application (`npm start`) before `mde verify`.
- **[Entity Class](metamodel/design/model/entity-class.md):** the App Runner runs the application's class (`mde runtime` was named).
- **[The bootstrap](bootstrap.md), a new guardrail: never take control of the user's computer.** No driving their desktop, their own browser or their other applications, and no reading outside the project but the framework it uses. To see the application: its API, its tests, or a headless browser of the agent's own (Playwright); when only a person can judge it, ask the user to look. In the requirements benchmark a Codex agent reached for the user's desktop twice (`mde init` 0.4.76 writes the same in `AGENTS.md` and `CLAUDE.md`).

**What an application on the runtime must do:**
1. Add the five script roles above to its `package.json`, if the starter didn't write them (an application made before runtime 0.21).
2. In `specs/architecture/overview.md`, replace the runtime stack's old Targets (business requirements, UI design, prototype) with the stack's list above when it builds under Guided. A prototype keeps its three.
3. Make any role written by hand match the list (an agent may have written one before the starter did).

2026-12-09 — 0.7.3 — A project manifest need only name the paths that differ: a path `mde.json` leaves out takes its conventional folder (`./specs`, `./app`, `./work`, `./evidence`, `./method`). See [README](README.md#project-manifest).

2026-12-09 — 0.7.2 — A capability design keeps its processes: the workflows, as BPMN, for OWF to run.

- **[Capability design](metamodel/design/model/capability-design.md), its schema:** the `processes` section, as built on the `bpmn-process-mode` branch, unchanged. Each executable workflow of the capability is a process: `realizes` (the workflow), `title`, `version`, and `file` (`processes/<key>.bpmn`, beside the design), realizing the workflow element for element.
- **Workflow is OWF's** (bpmnServer4): it runs the definitions and owns their instances and tasks. The MDE runtime serves them at `/meta/workflow` and does not run them.
- **For an application:** `mde update`. No migration: a design with no processes has none.

2026-12-09 — 0.7.1 — On the MDE runtime, pages are the application's UI definition, not the capability design's.

- **[Capability design](metamodel/design/model/capability-design.md), Pages:** on the MDE runtime, a capability design's `pages` stay `{}`. The application's pages are its UI definition, `specs/design/ui.json`, valid against the runtime schema `@ai-mde/runtime/schemas/ui.schema.json` (MDE `specs/design/framework/runtime-schemas.md`). A profile page per main entity needs no definition; a dashboard and a page of the application's own are entries there.
- **For an application:** `mde update`. A capability design that still has pages is read: its dashboards are merged into the UI definition. A full-stack build designs its pages as before.

2026-12-09 — 0.7.0 — ABE is retired. The capability groups the entities; composition says which are parts of others.

- **No grouping concept but the capability** ([Entity, Location](metamodel/requirements/model/entity.md#location), [Capability](metamodel/requirements/model/capability.md)):
  - An entity's spec is under its home capability (`capabilities/<capability>/<entity>.md`).
  - An entity with parts may have a folder of its own, named after it, holding its spec and its parts' (`<capability>/<entity>/`, at any depth for a part with parts). The folder only keeps the files together.
  - Entity names stay unique across the application, and each entity has one home capability.
- **Parts are compositions.** That an entity is part of another is its parent's Relationships row, Kind `composition`, with its Cascade, not where its file sits. A part has no page of its own: it is edited in its parent's profile page.
- **The diagrams:**
  - [The conceptual data model](metamodel/requirements/diagrams/conceptual-data-model-diagram.md) shows each capability's main entities (those no composition makes another's part) and how they relate.
  - [The logical data model](metamodel/requirements/diagrams/logical-data-model-diagram.md) is one per capability (`erd-<capability>.md`), split per main entity (`erd-<entity>.md`) when it would show more than about a dozen entities.
- **A capability's overview lists `## Entities`**, its own first.
- **The Feature [Entity placement](features/business-requirements/entity-placement.md)** (`business-requirements-entity-placement`) replaces ABEs (`business-requirements-abe`). Its check is still `entity-placement`: every entity is under its capability, each folder there holds the spec of the entity it is named after, and names are unique. A check tag `@check:business-requirements-abe…` is now `@check:business-requirements-entity-placement…`.
- **The UI conventions** ([architecture/ui.md](architecture/ui.md), [page defaulting](features/ui-design/page-defaulting.md)): a profile page per main entity (its list, the chosen record, the records that refer to it, its parts edited in place), in place of a list and a detail page per ABE.
- **The page inventory** names a page's `entity` (`abe` before) ([coverage](metamodel/evidence/coverage.md)).
- **Removed:** the concept `metamodel/requirements/model/abe.md` and the Feature `features/business-requirements/abe.md`.
- **Why:** the ABE was a type with no file, defined by a folder convention, between the capability and the entity. The capability already groups entities, and composition, which the requirements state, says what is part of what. A third grouping concept was one too many ("subject folders" were considered and dropped for the same reason).
- **For an application:** `mde update`. No migration:
  - An ABE folder is an entity's folder, with its spec named after it.
  - An overview's `## ABEs` is read as `## Entities`.
  - An `erd-<abe>.md` is the page of that main entity with its parts.
  - A page inventory's `abe` is read as `entity`.
  
  New entities go directly under their capability, or in their parent's folder when they are its parts.

2026-12-09 — 0.6.1 — A design relationship keeps its Kind: composition, association or reference.

- **`kind` on a design relationship** ([capability design](metamodel/design/model/capability-design.md), its schema): the requirement's Kind, from the Relationships row of the entity referenced. Absent, it is `association`.
- **Composition:** the record belongs to the one it references and has no life of its own. Deleting the parent deletes it (`onDelete: cascade`), and it is listed and edited inside its parent's profile page.
- **Why:** the design kept only the foreign key, so composition, which the requirements state, was lost on the way to the runtime. Composition replaces ABE as the way an entity's parts are known (MDE `specs/architecture/framework-first.md`).
- **For an application:** `mde update`. No migration: a relationship with no `kind` is an association, as every relationship behaved before. The MDE runtime 0.11.0 reads `kind` and applies a composition's cascade.

2026-12-01 — 0.6.0 — The Meta-model is a tree: areas, groups by purpose, types; index.md is its entry.

- **Groups by purpose** inside each area: Requirements › Model (domain, capability, entity, role, glossary), Behavior (use case, workflow, business rule, business event), Diagrams; Architecture › Diagrams; Design › Model (capability design and its schema, design catalog and its vocabulary, entity design, entity class, authorization, data model), Interfaces (API contract, integration), Diagrams; Work › Progress (goal, strategy, targets, current work, status, questions, release notes), Feedback (review, annotation, finding). The types every area uses (Feature, Diagram, Documentation) are in `shared/`. The conventions and tool files stay at the root.
- **[index.md](metamodel/index.md) is the entry:** the whole tree, each type with its icon and description; each group has a README listing its types. Both are generated from the definitions by `scripts/metamodel-index.mjs`, so they cannot drift from them (the contract test runs it with `--check`).
- **Every type has its own icon.** Twelve shared one: Capability 🧭, Entity Class 🧬, Goal 🏁, Work Targets ✅, Strategy ♟️, Use-Case Diagram 👥, Conceptual Data Model Diagram 🗺️, Logical Data Model Diagram ⛓️, Navigation Diagram 🚦, Physical Data Model Diagram 💾, Capability Design ⚙️, Architecture Diagram 🏛️, Design Catalog 🗃️.
- **Why:** the areas mixed concept types, diagram types and JSON schemas in one flat folder, and the index was a flat list per area.
- **For an application:** `mde update`. No migration: a type id is still its file name, wherever the file sits, so every `type:` in the Specs keeps resolving. Links into the Meta-model were rewritten throughout the Method; an application's own Specs that link to a Meta-model page by path (rare) point at the old place until updated. MDE's tools read the capability design schema and the design vocabulary from either place, so an application not yet updated still verifies.

2026-11-16 — 0.5.0 — What MDE's tools read, and the acceptance probe: the evidence comes from the test runners and from the running application, not from files the build writes.

- **[What MDE's tools read](architecture/formats.md)**, a new page: the exact formats `mde verify` and the probe read, each with an example. Where the scripts are; the test runners' own output in `$MDE_RESULTS_DIR` (TRX, Playwright or Cucumber JSON, Cobertura, LCOV), with coverage under `backend/` and `frontend/`; the probe's two development endpoints and `mde-probe.json`; the error body. In samples/hr-dot-net4 the build wrote its own scenario report and coverage summary, and `mde verify` counted them; an agent building hr-dot-net3's skeleton read the tools' source 24 times to learn these formats.
- **The [contract](architecture/overview.md)** gains three things, for the probe: in development the application lists the route of each operation at `{api}/__mde/operations` (item 3) and signs in a seeded person of a role at `{api}/__mde/session` (item 6); and the server decides authorization before it validates input or looks the record up (item 6). Item 3 says the runners write into `$MDE_RESULTS_DIR`.
- **[Runtime scripts](features/server/app-runtime-scripts.md):** `mde:test`'s runners write their own output into `$MDE_RESULTS_DIR`; results written anywhere else are shown as reported by the application. **[Gherkin traceability](features/testing/gherkin-traceability.md):** scenarios are run by the stack's own Gherkin runner (cucumber-js on Node, Reqnroll on .NET), no longer "by Cucumber". **[Use-case execution report](features/testing/use-case-execution-report.md):** each suite's runner writes its report into `$MDE_RESULTS_DIR`.
- **Why:** the MDE generation approach (`work/current/mde-generation-approach.md` in the MDE repository), phase 1. MDE checks the work instead of teaching the agent how to do it; the checks must not rest on files the builder writes.
- **For an application:** `mde update`. Then, so `mde verify` counts from the runners and the probe can run: have `mde:test`'s runners write into `$MDE_RESULTS_DIR`, and add `{api}/__mde/operations` and `{api}/__mde/session` in development (or an `mde-probe.json`). Until then nothing fails that passed before: results are shown as reported by the application, and the probe as not run.

2026-11-13 — 0.4.3 — The .NET 10 stack.

- [`dotnet10`](stacks/dotnet10.yaml) joins the [stacks](stacks/README.md): C#, .NET 10, ASP.NET Core, REST/JSON, PostgreSQL with EF Core, React, xUnit and Playwright, with ASP.NET Core authentication meeting the [contract's identity](architecture/overview.md#6-identity). samples/hr-dot-net carried it in its own Method copy; it is now the Method's, so `mde init --stack dotnet10` offers it.
- **For an application:** `mde update`. No migration.

2026-11-13 — 0.4.2 — The enhanced use case (preview) is off.

- [Enhanced use case](features/business-requirements/enhanced-use-case.md) is set to `status: off`: it is left out of every Target, and use cases are written in the standard form ([Use case](metamodel/requirements/behavior/use-case.md)). In samples/hr-dot-net, use cases not in the enhanced form were most of the business-requirements audit's Findings, each a round of rewriting. The tools read both forms, so a use case already written in the enhanced form keeps working.
- **For an application:** `mde update`. No migration.

2026-11-13 — 0.4.1 — A Feature is proven once; structural Checks are judged by the audit; the largest Targets condensed.

- **A Feature is proven once, on its shared implementation.** Every promise of an applied Feature is proven by a passing scenario tagged `@feature:<id>/<promise>` on any object that applies it, no longer on every object: the Feature is implemented once ([Engineering for reuse](features/server/engineering-for-reuse.md)), so its implementation is what is proven, and one object's proof stands for the others. The Features row reports each promise once per Feature (`verification/steps.mjs`: *every promise of every applied Feature must be proven by a passing scenario*). [Optional Feature realization](features/application-design/aspect-realization.md), [Readable test data](features/testing/readable-test-data.md), the [Design Catalog](metamodel/design/model/design-catalog.md) and the [Evidence Package](metamodel/evidence/evidence-package.md) say so.
- **Structural Checks are judged by the audit, not by a linter the application writes.** `layers-kept`, `shared-independent`, `slices-isolated`, `typed-boundaries`, `rules-in-domain` and `no-runtime-specs` are `ask` Checks now: a second agent answers them reading the code, as it judges the architecture. An application no longer writes a bespoke SARIF rule for each. The lint Checks behind a measured `mde verify` row (configuration, imports, logging, operation markers, placeholders, base path, reuse) stay.
- **Condensed**, with every name, file and field kept: [Complete design in JSON](features/application-design/complete-design-json.md), [Use-case wizards](features/ui-design/use-case-wizards.md), [Runnable migrate and seed](features/persistence/runnable-migrate-seed.md), [Install dev](features/server/install-dev.md), [Readiness logs](features/server/readiness-logs.md), [Operations against data](features/web-ui/operations-against-data.md). Compiled app Targets: about 16,500 words to 15,600 (18,600 before 0.4.0); design Targets 6,900 to 6,600.
- **For an application:** `mde update`. No migration. Scenarios proving a Feature on several objects still pass; the extra ones may stay.

2026-11-13 — 0.4.0 — A leaner Method for current models: an application contract instead of a prescribed architecture; one Capabilities step instead of five stages; tests specified by their outcomes.

From the review in `work/current/method-modernization-review.md`, `architecture-review.md` and `testing-docs-review.md`: built through the Method, samples/hr-dot-net took 900 steps and about $261; samples/hr-dot-net2, built in one prompt, took 73 steps and about $18, chose a better architecture on its own (a framework-free domain, rules on the entities, database safeguards), and tested the rules more sharply, but had no browser tests, no measured coverage, no diagrams, and none of the contracts MDE's tools need. The Method now prescribes what the model cannot know or does not do unasked, and leaves the rest to it.

- **[MDE application contract](architecture/overview.md)** replaces the prescribed `mdex-application` layering (the name stays, for `mde init`): eleven things every application provides whatever its architecture, because the tools, the Workbench, the tests or the audit depend on them (each capability's code can be found; the model is typed code and the Specs are not read at runtime; the `mde:*` scripts and the start contract; the root `.env`; the base path; identity; one request context in the logs; one error body with `error.rule`; what the UI exposes to tests and annotations; business events recorded; seed data). The builder **proposes the architecture** for the application, in the stack's idiom, with the decisions it needs (each with its reason and the alternative turned down), and the user confirms it ([Architecture](strategy/stages/architecture.md)). The general advice of `architecture/` (`api`, `deployment`, `domain-and-access`, `business-events`, `governance`, `observability-and-identity`, `persistence`, `testing`, `validation`) is removed: models apply it unprompted, and the audit still judges it. `@ai-mde/auth` moves to [stacks](stacks/README.md#authentication-on-node-ai-mdeauth); `architecture/ui.md` keeps the UI conventions and the page vocabulary, without the generic advice.
- **[Guided](strategy/guided.md)** is rewritten, at about half its length: the rules that never relax, stated once; Requirements, Architecture, **[Capabilities](strategy/stages/capabilities.md)**, Docs. Capabilities replaces the Design, App skeleton, Backend, Frontend and Testing stages: the skeleton, then each capability designed, built and tested together (its shared implementations first, its scenarios from the Specs before its code), verified when done. **The audit moves to where it pays:** the requirements when done; the architecture and the first capability before the next is built, since its patterns are the ones the others copy; the rest when the Goal is claimed. The Targets keep their `stage` labels, which the tools use to order them.
- **Said once.** The verify loop (one fix, then a Finding) and "never ask the user to run it" are stated in the Strategy, with a pointer from [bootstrap](bootstrap.md) and the commands; [`mde go`](commands/go.md) and [`mde proceed`](commands/proceed.md) are rewritten around steps and capabilities. Advice on how to use tools (read whole files, write files together, read the output once) is removed: the cost is controlled by fresh contexts per step and capability.
- **Architecture Features:** *Resolve selections into Specs* becomes *Propose and confirm*; *Content* asks for this application's decisions, never a restatement; the **interaction diagram is optional**, drawn where a flow is not plain from the architecture diagram (the architecture diagram stays required). `context-propagation`, `user-identity`, `shared-access-enforcer` and `cross-cutting-concerns`, which compiled into no Target, are removed: the contract states them.
- **Capability vertical slices** no longer prescribe route, service and repository folders: each capability's code can be found, shared code is its own module, and capabilities meet through services; `layers-kept` is reworded so (an application's lint rule for it may relax). **Engineering for reuse**, **Capability API boundary**, **Production runtime**, **Logging**, **OpenAPI contract**, **Versioned migrations** and **Persistence integration test** are condensed to what they require.
- **Testing by outcome.** The Testing baseline gains **Domain**: every business rule unit-tested on the domain type that holds it, at its boundaries, without the database (new `ask` Check `test-scenarios/rules-unit-tested`), where hr-dot-net2's tests were strongest. *End-to-end tests* and *Readable test data* are condensed; screenshots, tags and UI coverage, stated three times, are stated once, and *Gherkin traceability*, *Required-operation UI coverage*, *UI screenshots*, *Use-case execution report*, *Behavior test adapters*, *Check classification* and *Test correlation* are one line each. The outcomes `mde verify` measures are unchanged (every page and operation in a browser with screenshots, every rule both ways, storage read back, measured code coverage).
- **Docs** names its deliverables: a user guide by role and task, an operator guide, and a developer README saying where each business rule lives.
- **Not in this version** (they need tools work, and the review sequences them after a benchmark): a thin design on full stacks, a Feature proven once on its shared implementation rather than on every object, structural diagrams generated by a tool, and the integration contracts as per-stack templates.
- Compiled app Targets: about 18,600 words to 16,500; the Strategy and its pages 6,800 to 4,400; `architecture/` 5,900 to 2,600; the commands 3,400 to 2,700.
- **For an application:** `mde update`. No migration: an application's resolved architecture stays authoritative, and a Goal under way continues; its next step is named by the new step pages (Design, Skeleton, Backend, Frontend and Testing are now Capabilities).

2026-10-29 — 0.3.166 — Verify a piece once it is written; write a piece's files together.

- **Verify once a piece is written, not after each file** ([How a stage runs](strategy/guided.md#how-a-stage-runs), step 4). A piece is a stage's output, or, in Backend and Frontend, one capability's: `mde verify --current` once it is written, everything it reports fixed, then once more. What a run prints is read once, never searched again in the Evidence or rerun to read it. The full `mde verify` runs once as the stage completes, and once more after its fixes. Each stage page's **Verify in the loop** is now **Verify**, saying so; [bootstrap](bootstrap.md), [`mde verify`](commands/verify.md), [`mde proceed`](commands/proceed.md), [`mde go`](commands/go.md), [Strategy](metamodel/work/progress/strategy.md), [Targets](metamodel/work/progress/targets.md) and [Prototype](strategy/prototype.md) agree.
- **Write a piece's files together** (step 3): read what the piece needs once, whole and together, then write its files each whole, several in one step when the tool can, rather than a file or a fragment per step.
- Why: every step re-reads the whole context. In samples/hr-dot-net the main session took 900 steps at a 434K average context ($261), against 73 at 194K ($18) for samples/hr-dot-net2, built in one prompt in the same model and window. 144 steps ran verify, check and evidence (32 of them a full `mde verify`, about four times what the stages need); about 300 read code or Specs a fragment at a time (`grep`, `sed -n`); code was written at 1.25 tool calls a step, against 2.26.
- **For an application:** `mde update`. No migration.

2026-10-29 — 0.3.165 — One Strategy to build; audits when they pay; `mde go` a stage per context.

- **Controlled is retired into [Guided](strategy/guided.md)**, the Method's one Strategy for building; [Prototype](strategy/prototype.md) stays, for a Goal that shows the application before it is built. The Strategy follows the Goal. How closely the user follows is the command, not a Strategy: `mde proceed` stops after each stage, `mde go` goes on to the Goal. What Controlled added is Guided's now: the whole verified as each stage completes, the Architecture and stack confirmed by the user before the skeleton ([Architecture](strategy/stages/architecture.md)), and releases verified (every applicable Check passed or waived, the audit clean, blocking Findings fixed or accepted). Its "questions wait" and "choices confirmed" were `mde proceed`'s by another name. Every stage page's **Controlled:** line is folded in or dropped; [Strategy](metamodel/work/progress/strategy.md): `verification: optional | staged` (`delayed` and `immediate` read as `staged`).
- **[Verify and audit](strategy/guided.md#verify-and-audit)**, one table: the whole verified as each stage completes; the Targets later stages build on (the requirements, the architecture, the designs, the API, server, persistence and integration) audited as their stage completes, the rest (dev setup, run app, web UI, testing, evidence, documentation, deployment) once when the Goal is claimed; after a fix, a **focused re-audit** of the fixed Findings only ([`mde audit F-019 F-020`](commands/audit.md)), which keeps the Targets' `audited` dates; before a release, the audit of every Target whose audit is older than its last change. In samples/hr-dot-net (Controlled) 15 audits cost about a third of the run, nine of them whole re-audits at $8–18 each against $1.50 for a focused one; the Design audit, waived at Design, found 15 Findings after the Backend was built on it.
- **[`mde go`](commands/go.md) runs each stage in a fresh context**: a stage agent per stage (per capability for Backend and Frontend), given the pages, the Goal and Status; the agent running `mde go` keeps only the hand-offs. Without sub-agents, a hand-off in Status at each stage's end, for a new session's `mde go`. In samples/hr-dot-net one context grew to 965K tokens and was re-read on every step: the `mde go` phase cost $99 at a 762K average, against $12 for as many steps after a compaction. It waits for the stack confirmation as for the Strategy, and audits what nothing builds on when the Goal is claimed.
- **For an application:** `mde update`, with MDE tools 0.3.231. A Goal or Current Work that names Controlled is rewritten to Guided (`strategy: guided`, the links); its stricter gates are Guided's now. No other migration.

2026-10-28 — 0.3.164 — An operation's `failures` are only its own.

- **[Capability Design](metamodel/design/model/capability-design.md)** and **[Complete design in JSON](features/application-design/complete-design-json.md)** (application-design): an operation's `failures` lists only the ways that operation fails; the ways every operation fails (signed out 401, not granted 403, its record not found 404, invalid input 400, a stale version 409 where optimistic concurrency applies) are stated once by the [standard errors](optional-features/behavior/standard-errors.md) and the architecture, never per operation. An operation with no failure of its own has no `failures`. In samples/hr-dot-net the repeated standard failures were about a tenth of the design JSON; no tool reads them. The compiled meaning (titles, descriptions, rule wording and conditions, use cases) stays: the MDE runtime and `/meta` read only the design, the Authorization is derived from its use cases, and its removal is the later move to one model.
- **For an application:** `mde update`. Remove the standard failures from each operation's `failures` when the design is next regenerated; the schema already allows an operation without them. No migration.

2026-10-28 — 0.3.163 — Typed boundaries; behavior on the domain types; idiomatic code.

- **[Engineering for reuse](features/server/engineering-for-reuse.md)** (server):
  - **Typed boundaries:** each operation's request and response is a type in the stack's terms (a C# record, a Rust struct with serde), generated from its inputs and outputs in the design; routes, services and the generic path take and return them, never untyped JSON, and the OpenAPI contract is produced from them by the stack's tooling.
  - **Behavior on the domain types:** a rule or transition of one entity is a method of it, hand-written beside its generated declaration (a C# partial class, a Rust `impl` block), so the generator owns the fields and the developer the behavior; a rule spanning entities is a small unit named for it. A service loads, calls the domain, and stores, with no rule logic inline. Both are unit-tested without the database.
  - **Idiomatic code:** generated and hand-written code follows the stack's conventions, readable by a developer who knows the stack but not MDE.
  - New lint Checks `typed-boundaries` and `rules-in-domain`. From comparing samples/hr-dot-net (`JsonObject` bodies, rules as lambdas in services) with a hand-written Clean Architecture build (typed DTOs, rules on entities and in rule classes).
- **For an application:** `mde update`. An application whose routes or services pass untyped JSON, or whose rules are inline in services, generates the operation types and moves the rules onto its entities (partial classes, `impl` blocks) or into named rule units, with unit tests, when it next works on the backend.

2026-10-28 — 0.3.162 — The shared module is its own compile unit; slices meet through services.

- **[Capability vertical slices](features/server/capability-vertical-slices.md)** (server): where the stack has compile-time modules (a .NET project, a Rust crate, a workspace package), the shared code is its own module: the slices depend on it, it depends on no slice, so the compiler keeps the direction that only lint kept before. A slice reaches another capability only through that capability's service, never its repository or internals; types the slices exchange live in the shared module. New lint Checks `shared-independent` and `slices-isolated`. From comparing samples/hr-dot-net (slices, one project, a repository importing another slice) with a layered Clean Architecture build (boundaries enforced by project references, a capability scattered across four projects).
- **For an application:** `mde update`. An application with its shared code inside the API project moves it to its own project (crate, package) when it next works on the backend, and replaces any cross-slice repository or entity use with a call to the other capability's service; its architecture overview says so.

2026-10-28 — 0.3.161 — The model is typed code; the Specs are not read at runtime.

- **[Engineering for reuse](features/server/engineering-for-reuse.md)** (server, application-design): each entity's model is declared once in the code, in the stack's own terms (a C# entity class and its EF configuration, a Rust struct and its entity), written or generated from the design; that is its one declaration, not a restatement of the design. Except on the MDE runtime, the application never reads `specs/` at runtime, nor a copy shipped with the binaries: a model loaded from the design's JSON with records as string-keyed dictionaries is a second MDE runtime. The common path is generic over the typed model (generic repositories and services, base classes, hooks), not over untyped records. `model-declared-once` asks for typed code; new lint Check `no-runtime-specs`. An agent read "never restate an entity's fields" as "read the design at runtime" (samples/hr-dot-net).
- **For an application:** `mde update`. An application that loads its model from `specs/design` at runtime (outside the MDE runtime) replaces it with typed entities, its repositories and services generic over them, when it next works on the backend; its architecture overview says so.

2026-10-28 — 0.3.160 — Shared implementations first; scenarios written in Design.

- **Backend:** the shared implementations come first: before the entities' code, each Feature the design applies to the scope that the stack does not provide (error responses, validation, audit, locking, events, authorization), proven by its promises before an entity relies on it. Only what the design applies; a Feature a later capability brings is built first within that capability. An operation is built against the scenarios Design wrote, and done when they pass.
- **Frontend:** the shared controls come first (the related-record display and picker, the lifecycle transition control, the loading, empty and error states, the header controls), used by every page, only those the pages in scope use.
- **Design:** when the Goal keeps the Testing Target, the behavior scenarios of the scope are written here, before the code, from the Specs: each use case's flow, alternatives and outcomes; each rule's satisfying and violating cases; each promise of each applied Feature on each object. Gherkin in `tests/`, tagged; their step adapters come with the code; until they run they prove nothing.
- **Testing:** no longer where the first tests are written: it completes the coverage, runs the whole suite, and keeps the evidence. **[Test scenarios](features/testing/test-scenarios.md)** (testing Target): written before the code, in Design.
- **For an application:** `mde update`. Work already past Design keeps its tests; the order applies to the next scope designed. No migration.

2026-10-28 — 0.3.159 — Every Feature the code keeps is implemented once, where the architecture says.

- **[Engineering for reuse](features/server/engineering-for-reuse.md)** (server): implemented once is every Feature the code keeps, build or optional, that the stack does not provide (its `features:`), not only the optional ones the application applies: one shared component every object calls, or, for a rule of the code rather than a mechanism, a convention its Check enforces. Which is which is the AI's judgment. On a stack with no shared package (`dotnet10`, `rust-loco`), the application writes these itself, as the MDE runtime is for its applications.
- **[Architecture content](features/architecture/content.md)** (architecture): the overview says, in a few lines, where those shared implementations live and how an entity's code reaches them, so design and build use them rather than each capability inventing its own.
- **For an application:** `mde update`. An application on a stack without a shared package adds the few lines to its architecture overview when it next revisits the architecture. No migration.

2026-10-27 — 0.3.158 — `mde go`: on to the Goal without stopping.

- **[`mde go [goal]`](commands/go.md)** (new): proceed, verify, fix, stage after stage, to the Goal. It is the user's standing approval to move from stage to stage without waiting at each: each stage's work is done and verified in the loop as before; then the whole is verified (`mde verify`, whatever the Strategy, so the Evidence proves what is approved; the audit where the Strategy calls for it) and what it reports fixed, once each; a stage that passes is recorded under **Approved** *by `mde go`* and the next started. A question takes its default and is recorded as a Question; it stops only for a decision no default can make (money, something outside the project, what cannot be undone, a contradiction of the Goal), for a stage that does not pass once nothing else in it is left (never a waiver), or at the Goal's last stage. Where it stops, it says once what was done, the defaults taken, the Findings, and why. The Strategy is still the user's choice, and a new instruction ends it.
- Named beside `mde proceed` in the [bootstrap](bootstrap.md), the [README](README.md), [Proceed](commands/proceed.md), [Guided](strategy/guided.md#how-a-stage-runs), and [Status](metamodel/work/progress/status.md).
- **For an application:** `mde update`, with MDE tools 0.3.229 (a new application's `AGENTS.md` names it). An existing `AGENTS.md` lists the commands without it; the bootstrap is what the agent reads, so `mde go` works without changing it. No migration.

2026-10-27 — 0.3.157 — Executable workflows are on hold.

- **Executable workflow** (the preview Feature of 0.3.155) is taken out of the Method: a workflow describes and does not execute; `design.json` has no `processes`; the six process checks are gone; an event's `on` no longer names `process:<key>` (0.3.154). The Feature is kept as [work/future/executable-workflow.md](../work/future/executable-workflow.md), its implementation on the `bpmn-process-mode` branch.
- Kept: the verify fixes of tools 0.3.223, 0.3.225 and 0.3.226 (findings F-001, F-002, F-005).
- **For an application:** `mde update`, with MDE tools 0.3.227. An application that wrote a process (samples/insurance) keeps its files; verify no longer reads them, and `design.json`'s `processes` no longer validates: remove it, or wait for the Feature's return.

2026-10-22 — 0.3.156 — The Method's version is written again.

- **[VERSION.md](VERSION.md)** names the Method's version again. It was left empty by the 0.3.154 and 0.3.155 changes, so `mde --version` and `mde update-app` reported the Method's version as unknown (samples/insurance, finding F-004).
- **For an application:** `mde update`, with MDE tools 0.3.225, which also shows a Check whose rows belong to a Target not kept yet by its own result (finding F-002). No migration.

2026-10-22 — 0.3.155 — Executable workflows: the AI writes the BPMN process, and verify proves it (preview).

- **Executable workflow** (new, `status: preview`), one Feature across the stages:
  - **Requirements:** a workflow says `executable: true`; its Trigger names the business event that starts it; every Step is a person's (a Role, the use case they run), the system's (`System`, the entity operation), or a **Waits** step (the business event, a deadline); Outcomes and alternatives are named; a step names what it reports.
  - **Architecture:** an ADR names the process engine (on the MDE runtime, BPMN Server through @ai-mde/process-bpmn); it acts only through the application's API, as its own principal; its state is in the application's database.
  - **Design:** the designer writes `specs/design/capabilities/<capability>/processes/<key>.bpmn` from the workflow, element for element (a user task per person's step with the role as its candidate group, a service task per system step naming `<Entity>.<operation>`, a message catch per wait named after the event, a timer per deadline, an exclusive gateway per alternative with a default, an end event per outcome, a throw per reported event), with no scripts and no diagram interchange; `design.json`'s new `processes` (realizes, title, version, file); and the subscriptions that start, advance and wake it. `mde authorization` grants the engine's role (`processEngine`) what it does.
  - **Prototype:** `MDE_PROCESSES=bpmn`; the runtime deploys the design's processes.
  - **Verify:** six checks (`processes-realize-workflows`, `-deploy`, `-match-workflows`, `-reference-design`, `-complete`, `-wired`), their steps in verification/process-steps.mjs.
- **[Capability design](metamodel/design/model/capability-design.md)** and its schema: `processes`. **[Workflow](metamodel/requirements/behavior/workflow.md):** may be executable.
- **For an application:** `mde update`, with MDE tools 0.3.224 and @ai-mde/runtime 0.13.0. An application with an executable workflow writes its process in Design, then `mde authorization` and `mde verify`.

2026-10-22 — 0.3.154 — A process reports business events.

- **[Capability design](metamodel/design/model/capability-design.md):** an event's `on` may name a process (`process:<key>`): the process reports it, from a throw event (a message or signal) named after the event's id, so the event is `source: external` (capability-design.schema.json's pattern). On the MDE runtime, the process engine reports it through `POST /api/business-events`, about the process's business reference of the event's subject; a throw named otherwise stays between processes.
- **For an application:** `mde update`, with @ai-mde/runtime 0.12.0 and @ai-mde/process-bpmn 0.3.0.

2026-10-21 — 0.3.153 — One process, one port, and nothing built to start (on the MDE runtime).

- **[Prototype](features/prototype/prototype.md):** an application on the runtime is one process on one port (`MDE_RUNTIME_PORT`): the runtime serves its API, its own routes (the `Application`'s `handleRequest`) and its pages (`app/frontend/`, through Vite inside the runtime in development, the built files in production). The pages call their own origin: no `config.json`, no runtime address, no cross-origin requests, no `folder=`. `MDE_SERVE_PAGES=false` for pages hosted elsewhere. Nothing is built to start: the runtime runs the application's TypeScript as it is, and Vite transforms the pages; a build is for a production bundle and the type check. `"mde": { "url" }` names `MDE_RUNTIME_PORT`.
- **[Configuration](features/server/env-contract.md):** on the MDE runtime, the application's one port is `MDE_RUNTIME_PORT`; `WEB_PORT` and `API_PORT` are a full stack's.
- **[User guide](features/documentation/user-guide.md):** `guide-page-sections` no longer counts toward the Documentation row, which says whether the guides exist.
- **For an application:** `mde update`, with MDE tools 0.3.222 and @ai-mde/runtime 0.9.0. On the runtime: drop the pages' own server and `config.json`, have the pages call their own origin, start the runtime alone on `MDE_RUNTIME_PORT`, and remove `WEB_PORT` (and a separate `MDE_RUNTIME_URL`) from `.env`.

2026-10-20 — 0.3.152 — Two more checks read a Feature's concepts and columns (HR-Prototypex).

- `use-case-references` and `design-use-cases` (`verification/`): an operation a use case invokes on a concept a capability's Features contribute is declared by the Feature (as `mde authorization` reads it since 0.3.149).
- `database-matches-mapping`: a column a Feature adds (the design's `extra`) is checked for its type, not for whether it may be empty, which the design does not say and the Feature's realization decides.
- An attribute a Feature adds (optimistic-concurrency's `version`) is not declared again in the entity's requirements or designed as an attribute: the runtime refuses a model where both give it. Its column is in the design's `extra`.

2026-10-20 — 0.3.151 — Online help: the user guide beside each page.

- **New optional Feature [`online-help`](optional-features/behavior/online-help.md):** on the right of every page, the user guide's section for that page and, below it, what the design says of the page for the user reading it (the actions their roles allow, the fields, the rules that may refuse them with their messages, where to go next). One user documentation, read two ways; the design's part is never out of date. Promises `page-section-shown`, `follows-the-page`, `only-what-you-may`, `design-facts-match`. Realized by `@ai-mde/help` on both stacks: the MDE runtime serves it; a NestJS application imports `HelpModule`.
- **[User guide](features/documentation/user-guide.md):** a section per designed page, anchored by its page-set id (`<a id="cases"></a>` before its heading), linking the walkthroughs that pass through it, not repeating the design's facts. New check `guide-page-sections`.
- **Stacks:** `mde-runtime` and `nest-carbon` name `help: mde-help` and list `online-help`.
- **For an application:** `mde update`, with MDE tools 0.3.219 (the check reads the guide's anchors). An application with a user interface gives each page its section in `app/docs/user-guide.md`; one that applies `online-help` adds the panel to its layout.

2026-10-20 — 0.3.150 — The runtime is where the project's .env says, for the Workbench too.

- [Prototype](features/prototype/prototype.md): the Workbench's Start runs `mde:start` with the project's `.env` and sets only `MDE_PROJECT`. Where the runtime is, is the `.env`'s alone, for the application's scripts, its pages and the Workbench: `MDE_RUNTIME_URL`, else `MDE_RUNTIME_PORT`, else 3092. It is never the Workbench's own address. The Workbench used to set `MDE_RUNTIME_URL` to itself, so an `mde:start` that starts its runtime (HR-Prototypex's) bound `127.0.0.1:<the Workbench's port>` and took the Workbench's requests.
- **For an application:** `mde update`, with MDE tools 0.3.218. A project's `.env` names its runtime's port (`MDE_RUNTIME_PORT`), apart from the Workbench's (`MDE_WORKBENCH_PORT`).

2026-10-20 — 0.3.149 — The checks read the requirements on a Feature's concepts (HR-Prototypex F-010).

- **A contributed concept in the requirements** ([Feature](metamodel/shared/feature.md#a-feature-that-contributes-concepts), [Use Case](metamodel/requirements/behavior/use-case.md)): a use case invokes its operations by linking the Feature's file with the concept's name (`- WorkItem — Create, Complete`); a rule on it is linked from the capability's `### Extends <Concept>`; a page may be for it.
- **The checks** (`verification/`): `rule-ids` accepts a rule linked from an `### Extends <Concept>`; `design-pages` knows the contributed concepts, their attributes and operations; the design catalog may record a Feature that applies to a `capability`; `database-matches-mapping` reads a `target` as its six columns, a reference as the type of the key it refers to (a list entry's text `code`), and PostgreSQL's type names as the design's short ones (`timestamp with time zone` is `timestamptz`).
- **For an application:** `mde update`, with MDE tools 0.3.217 (`mde authorization` derives the grants for a contributed concept). A use case that names its concepts only in its Flow adds them to `## Invoked Entity Operations`, then runs `mde authorization`.

2026-10-19 — 0.3.148 — Work items realized by the runtime.

- **The runtime realizes `work-items` and `comments`** (@ai-mde/runtime 0.7.0, `src/work/`): its Entity Classes for the contributed concepts, bound to the design's entities by `provider` (an application's own class for one extends the runtime's: `class WorkItem extends WorkItemClass`, calling `super` in each hook); the target type (six columns on PostgreSQL); the fixed rules (no cycle, the depth counting the moved subtree, grants on both parents of a move, active list entries, nothing deleted, a linked record restricted while its work item is open, comments deleted with their record, a child read by its own grants); "my work" (`GET /work`); history always kept.
- **[Schema](metamodel/design/model/capability-design.schema.json): `provider.options`**, the parameters the capability applied the Feature with (the runtime reads them: `about`, `workItems.maxDepth`, `comments`, `assignees`), and **`provider.concept`**, when the entity's name is not the concept's (a prefix). [Complete design in JSON](features/application-design/complete-design-json.md) says so, and that the Feature's events realize the overview too.
- **The target type** ([Feature](metamodel/shared/feature.md#a-feature-that-contributes-concepts)): an assignee may also be a `user`, a `role` or an `agent`, by id.
- [Comments](optional-features/collaboration/comments.md): its read operation is `read` (a comment, or those about a target: `?about=Entity:id`), not `list`.
- **For an application:** `mde update`; a capability that applies `work-items` regenerates its design with `provider.options`.

2026-10-19 — 0.3.147 — Compiling a Feature's concepts into the design, and checking them.

- **[Complete design in JSON](features/application-design/complete-design-json.md): the concepts a Feature contributes.** A capability that applies `work-items` (or `comments`) has each contributed concept, and those of the Features it uses, as an entity of its `design.json`: the Feature's attributes, operations, states and fixed rules; `realizes` the capability's overview; **`provider`** `{ feature, version }` (the Method version it was compiled at); storage named apart (`wi_`); the Feature's events in its `events`; the capability's `### Extends <Concept>` additions in the same entity. New check **`design-contributed`**: each contributed concept designed in the capability that applies it, as the Feature defines it, at the Method's version (an older one is work to do, not a failure); nothing added that neither the Feature nor the capability's extension declares; no contributed entity a capability does not apply; no clash with an entity of the requirements. `design-complete` no longer reports a contributed entity as undeclared.
- **[Schema](metamodel/design/model/capability-design.schema.json):** an entity's `provider`; the business types `object` and `target` (stored as `<column>_kind`, `_entity`, `_meta`, `_id`, `_anchor`, `_title`).
- **Scope `capability`:** a Feature applied by a capability, in its overview's `## Features` ([Capability](metamodel/requirements/model/capability.md): its parameters as JSON, `### Extends <Concept>`, and `### Lists` for the initial entries); `work-items` and `comments` are applied there.
- **[work-items](optional-features/collaboration/work-items.md):** every concept as a table (its key: `id`, or a list's `code`), the operations each has, WorkItem's states. `compile-optional-features.mjs` carries each contributed concept's attributes (type, required) and operations into the catalog.
- **For an application:** `mde update`, with MDE tools 0.3.216 (they read the capability's Features and extensions for the check). Then regenerate the design of a capability that applies `work-items`.

2026-10-19 — 0.3.146 — Work items: a Feature that contributes concepts.

- **New optional Feature [`work-items`](optional-features/collaboration/work-items.md)** (case work, renamed): a hierarchy of work items (a case is one with children) that people and agents classify, break down, move, assign and complete. It contributes WorkItem, WorkItemType, Assignment (many, typed: Responsible, Approver, Candidate …), AssignmentType and Link; uses `comments` and `hierarchy`; its parameters (`about`, `workItems`, `comments`, `assignees`, `lists`), fixed rules, nine business events (*Work Item Created*, *Reclassified*, *Moved*, *Completed*, *Cancelled*, *Reopened*, *Assigned*, *Unassigned*, *Comment Added*), glossary and nine promises. Decided: one type per work item (tags for more); a child is read by its own grants, not its parent's; a record's comments are deleted with it.
- **[Comments](optional-features/collaboration/comments.md)** contributes the Comment concept: about one target (a record or a design element), immutable, read by what it is about, deleted with its record, promoted into a work item; two new promises (`immutable`, `deleted-with-record`).
- **[Feature](metamodel/shared/feature.md#a-feature-that-contributes-concepts): a Feature that contributes concepts** (`contributes`, `uses`, and the *Concepts*, *Events* and *Glossary* sections): defined in the Method, applied in the requirements with its parameters, compiled into the design as entities with `provider`, realized by the runtime; nothing added at run time. Extending a contributed concept (`### Extends <Concept>` in the capability's requirements), and the **`target`** type (a record, a design element, or a passage), also in [Entity](metamodel/requirements/model/entity.md).
- [Capability](metamodel/requirements/model/capability.md): a *Features* section for the Features that contribute concepts, their extensions and initial lists.
- [Hierarchy](optional-features/data/hierarchy.md): the root and descendants; the depth counts a moved subtree (promise `descendants`). [Assignment](optional-features/collaboration/assignment.md) points to `work-items` for typed, many assignments.
- **Condition `filled`** (present and not only spaces), in the [Capability Design](metamodel/design/model/capability-design.md) and its schema; the runtime evaluates it.
- `scripts/compile-optional-features.mjs` carries `contributes`, `uses` and `events` into the catalog and checks them: each contributed concept defined, one contributor per concept, each event on a concept of the Feature or of one it uses.
- **For an application:** `mde update`. Nothing changes until a capability applies `work-items`; the compilation that expands it into the design is next.

2026-10-19 — 0.3.145 — Business events in the design: what happened, and what happens next.

- [Capability Design](metamodel/design/model/capability-design.md#events): two new sections, in the [schema](metamodel/design/model/capability-design.schema.json) too:
  - **`events`**, what happened, compiled from the requirements' [Business Events](metamodel/requirements/behavior/business-event.md): `subject`, `on` (an operation, a transition, a custom operation, or `use-case:<id>`), `when`, `changed`, `raisedBy` (`detected`, or `code` for one the operation's method raises by name), `facts`, `version`, `source`. Nothing about who reacts.
  - **`subscriptions`**, what happens next, in the capability that reacts: `on` (events by id), `when` (on the facts), exactly one `do` (`handler`, `webhook`; `notify`, `process` and `case` as they are realized), `from`, `active`.
- [Complete design in JSON](features/application-design/complete-design-json.md): each Business Event is in the design's `events`, each reaction in the reacting capability's `subscriptions`, and an event the code raises is declared on the operation that raises it.
- The runtime records and delivers them (`@ai-mde/runtime`'s `src/events/`; mdex `docs/business-events.md`): recorded in the transaction that produced them into an append-only outbox, delivered after commit by subscription, one sender per delivery, at least once, in order per subject, retried, dead after the last attempt.

2026-10-19 — 0.3.144 — The application as a class, and Own Records Only realized.

- [Entity Class](metamodel/design/model/entity-class.md): `app/backend/app.ts` may export the application itself, a class extending the runtime's `Application` (`@ai-mde/runtime` 0.5.0), when it needs more than its Entity Classes:
  - a component of its own, or one replaced in `configure(c)` (an authorizer that adds a decision after the grants, never instead of them);
  - something to do once started (`onStart`);
  - a hook on every transaction (`beforeTransaction` … `afterTransaction`, before each Entity Class's).

  `mde runtime` runs that class, as `node app/backend/app.ts` does (`if (import.meta.main) Application.main(MyApp)`); a module exporting only `entityClasses` runs as a plain Application, as before. The [Prototype](targets/app/prototype.md) Target says so.
- [Own Records Only](optional-features/security/own-records-only.md) gains its parameters and a realization:
  - `roles`: the roles limited; a principal holding any other role is not.
  - `owner`: what makes a record one's own: a reference to an entity applying User Account, or `$self`. Without it, inferred; an entity with nothing to own it by does not load.
  - Others' records are not found by id rather than refused, so their existence is not shown.
  - The [mde-runtime stack](stacks/mde-runtime.yaml) realizes it (its `GrantAuthorizer`).

2026-10-19 — 0.3.143 — A review of the Method: what drifted, put back in step.

- **[README](README.md):**
  - **Who sets behaviour.** It said the Strategy is the only behavioural authority, with no always-applicable rule, while the [bootstrap](bootstrap.md) sets rules for every Strategy. It now says so: the agent verifies its own work in the loop and runs its own checks; only `mde verify` writes the Evidence; no unrun check is presented as passed, and none is met by its shape alone. Everything else is the Strategy's.
  - **The Specs layout:** `specs/requirements/`, `specs/architecture/` (with the stack) and `specs/design/` (with each integration). `specs/technology/` and `specs/integrations/` are gone: nothing in the Method used them.
- **One concept, one name.** The build Features that realize an optional Feature in storage now name it:
  - [Optimistic locking](features/persistence/optimistic-locking.md) realizes [Optimistic Concurrency](optional-features/data/optimistic-concurrency.md), for each entity that applies it (before: "each entity the design marks as concurrently editable", with no link to how).
  - [Audit history](features/persistence/audit-history.md) realizes [Audit Trail](optional-features/data/audit-trail.md), with the fields its options ask for. It used to require `created_by` and `updated_by` always, while Audit Trail turns them off by default.
- **[Guided](strategy/guided.md), from a prototype:** identity no longer assumes the runtime trusts a named role. A prototype with users logs them in with `@ai-mde/auth`, and the build keeps the same package (its NestJS adapter, or `NodeAuthRoutes`), so users, login and sessions carry over. Also a list item that broke the stage's numbered steps.
- **[Stacks](stacks/README.md):** every preset names its `auth` mechanism and its `features:` (the optional Features a shared package realizes there). `web-default` and `web-pug` use `@ai-mde/auth` with `NodeAuthRoutes`; `cloudflare` chooses per application (the package is not proven on Workers).
- **[Build Features index](features/index.md):** generated by `compile-targets.mjs` from the Features. The hand-kept list had 78 of 150.
- **Rules where agents read them:** `runnable-migrate-seed` and `dev-login-page` stated rules in their Purpose, which no Target compiles; they are stated in their *Impact* sections, and the Purposes now describe.
- **Links:** the [architecture topics](architecture/README.md) and the [commands](bootstrap.md) are linked by name; a link to a Prototype section that no longer exists points to [Working with the user](strategy/prototype.md#working-with-the-user).
- **This changelog:** 0.3.68 was released for two changes (2026-10-06 and 2026-10-07). The entries are now together, newest first, with a note.

2026-10-18 — 0.3.142 — Custom operations are generated in the Entity Class.

- [Entity Class](metamodel/design/model/entity-class.md), a new section, Custom operations. An operation of an entity's design that is neither create, read, update, delete nor a transition (`approve`, `assignSkill`) has no default, so the AI generates it in the entity's Entity Class, as a method of the same name, `(record, ctx)`.
  - **How it runs:** the runtime authorizes it by its own name, checks the rules its design enforces, then calls it for `POST /api/<Entity>/<operation>`.
  - **What it may do:** it changes records only through `ctx.tx.run`, so each change is authorized and checked, and all of them are one transaction.
  - **When the method is missing,** the model does not load. Before, such an operation was silently left out of the runtime's model.
- [Prototype](targets/app/prototype.md): the application's own code is `app/backend/app.ts` and its Entity Classes, with a method for each custom operation.

2026-10-18 — 0.3.141 — Authentication on a NestJS backend.

- Authentication: a NestJS backend imports `AuthModule.forRoot({ auth, publicPaths })` from `@ai-mde/auth/nest` (the `/auth` routes, and `401` for a request with no login), reads `@CurrentPrincipal()` in its handlers, keeps the users with `PgUserStore` from `@ai-mde/auth/pg` (its table from `PgUserStore.migration()`, in the migrations), and calls `auth.provisioner` in the services that change an entity applying User Account, in the same transaction. An Express backend uses `NodeAuthRoutes` from `@ai-mde/auth/node`.
- [nest-carbon stack](stacks/nest-carbon.yaml): its `auth` names them.

2026-10-18 — 0.3.140 — Users who log in: the User Account Feature, and authentication with `@ai-mde/auth`.

- [User Account](optional-features/security/user-account.md), a new optional Feature: an entity whose records are people (an Employee, a Client Contact) gives each record a user, found by its email or created, in the record's transaction.
  - **Roles:** the user holds the Feature's `roles`, and any of its own an administrator gives it.
  - **One person, one user:** the same email in two records, of one entity or two, is one user holding both records' roles.
  - **Inactive:** a changed email moves the link; a deleted, soft-deleted or no-longer-`active` record keeps its link, inactive.
  - **Proven by** four promises: `linked`, `one-person-one-user`, `email-moves`, `inactive-loses-roles`.
- Authentication: on a Node stack, the mechanism is `@ai-mde/auth`.
  - **Login:** email and password, scrypt hashes, a signed session cookie, and the `/auth` routes.
  - **Settings:** `.env`'s `AUTH_MODE` (`none`, the role the caller names; `local`, logins, the default once an entity applies User Account), `AUTH_SECRET`, `AUTH_SESSION_HOURS`, `AUTH_ADMIN_ROLE`.
  - **In development:** `AUTH_BYPASS` (pick a user, and get the same session a login gives) and `AUTH_DEV_PASSWORD`, both refused in production.
  - A user who is no record (an administrator) is in the seed's `$users`.
- [Prototype](targets/app/prototype.md): with users, the entities that are people apply User Account in their design. `/login` uses `/auth` (`settings`, `users` and `login-as` with the bypass, `login`, `me`, `logout`), and calls carry the session cookie (`credentials: "include"`), not role headers. Before users, the role headers as before. Scenarios run the runtime without users.
- [Login page](features/web-ui/dev-login-page.md) and [user profile in the header](features/web-ui/user-profile-header.md): their `@ai-mde/auth` routes. [Configuration](features/server/env-contract.md): the `AUTH_*` keys.
- Stacks: [mde-runtime](stacks/mde-runtime.yaml) realizes `user-account` and has `auth: mde-auth`; [nest-carbon](stacks/nest-carbon.yaml) has `auth: mde-auth`, through the package's NestJS adapter.
- [Feature](metamodel/shared/feature.md) parameters may also be a `list` or an `object` (a condition).

2026-10-17 — 0.3.139 — Scenarios for every operation, use case, rule and page, in the runtime's steps.

- [Prototype](targets/app/prototype.md): the AI writes scenarios for every operation, use case, business rule (held and refused) and page, as the testing Features require.
  - **The language:** Gherkin in the runtime's steps. `mdex-scenarios --steps` prints them, one line each, instead of a document to read; the application adds its own in `app/tests/steps.mjs` when none fits.
  - **In a browser:** tagged `@e2e`, the same phrases run there, on five conventions (`/login` with a button per role; the design page that offers the action; fields labelled with their attributes' titles; the button named with the operation's title; refusals in `role="alert"`).
  - **What the run prints:** the operations, use cases, rules and pages no passing scenario covers yet.

2026-10-17 — 0.3.138 — On the runtime, the AI writes the rules' scenarios and verify runs them.

- [Prototype](targets/app/prototype.md):
  - **Who writes them:** for each business rule, the AI writes the scenarios its requirement lists, and the role refusals its use cases imply.
  - **The form:** Gherkin, in the runtime's generic steps (`@ai-mde/runtime/testing`), in `app/tests/features/*.feature`, tagged `@rule:<id>`.
  - **How they run:** `mde:test` runs them with `mdex-scenarios`, each scenario on an empty store: in memory, and on a database made from the application's migrations when `.env` names one.
  - **Results:** they reach `mde verify` through the Cucumber report.
- [mde-runtime stack](stacks/mde-runtime.yaml): `scenarios: app/tests/features`.

2026-10-17 — 0.3.137 — The application's code for the runtime is one module: `app/backend/app.ts`.

- [Entity Class](metamodel/design/model/entity-class.md): an application gives its Entity Classes to the runtime in one module, `app/backend/app.ts`, whose `entityClasses` export names each entity's class; each Entity Class is in its own file beside it. An `entityClasses` entry for an entity the design does not have is a problem in the model. The per-file `app/classes/<Entity>.ts` of earlier applications still loads.
- [mde-runtime stack](stacks/mde-runtime.yaml): `app-code: app/backend/app.ts`.

2026-10-17 — 0.3.136 — A use case's changes must be offered by its pages.

- [Complete design in JSON](features/application-design/complete-design-json.md), `design-pages`: every operation a designed use case changes data with (create, update, a transition, its own operations) must be an action of one of the use case's pages. Before, an operation could be granted to the actors and invoked by the use case while no page offered it, so nobody could carry it out. That is how HR-prototype's client contacts could not be added. The new step: "every operation a designed `use-case` changes data with must be an action of one of its pages".

2026-10-17 — 0.3.135 — The runtime's log level is set in `.env`.

- [Prototype](targets/app/prototype.md) and the [mde-runtime stack](stacks/mde-runtime.yaml): `MDE_LOG_LEVEL` sets how much the runtime logs to `app/logs/runtime.log`:
  - `error`: faults only;
  - `warn`: also each refusal, with its code and rule;
  - `info`: also each request and its answer (the default);
  - `debug`: also what the engine did (each operation, record written, and rule checked).
- The Prototype Target also states again that the data-access module serves both sources, and that the runtime is its own server. A recompile from the Feature had dropped that wording, which had been edited in the Target only.

2026-10-17 — 0.3.134 — The runtime is its own server, on JSON or the application's database.

- [Prototype](targets/app/prototype.md) and the [mde-runtime stack](stacks/mde-runtime.yaml): the MDE runtime is its own server, separate from the Workbench. It runs as `mde runtime` for one application, on its own port (`MDE_RUNTIME_PORT`, default 3092), and `mde:start` starts it with the application. Its store is chosen in `.env`: `MDE_PERSISTENCE=json` (`app/data/data.json`, the default) or `postgres` (the application's own database, in the tables and columns its design names).
- [Configuration](features/server/env-contract.md): `SERVER_SOURCE` is `api` or `runtime`, whether or not the application has its own backend, because the one data-access module serves both and `.env` alone chooses. The Server source check (`env-declares-source`) now asks only that. The lint `frontend-reads-own-api` asks that no frontend code but the data-access module call either source. Before, an application with its own backend had to be on `api`.

2026-10-17 — 0.3.133 — The runtime has one API: `/api`.

- [Prototype](targets/app/prototype.md) and the [mde-runtime stack](stacks/mde-runtime.yaml): an application reads and changes records at `/api/<entity>[/<id>]`, and runs operations at `/api/<entity>/<operation>`. A read gives each record its references' display labels (`_labels`). `/data/<entity>` is gone.

2026-10-17 — 0.3.132 — One data-access module for both sources; `.env` alone switches.

- [Configured data sources](features/prototyping/data-source-switch.md): the pages' data-access module serves both the MDE runtime and the application's own backend, and `SERVER_SOURCE` in `.env` chooses between them. The module reads the choice when the application starts, from the server, not built into the pages, so switching is a change to `.env` and a restart. It maps the runtime's paths, `folder`, role header and field names (the design's) to what the pages use. Before, the module was replaced when the application got its own backend, so going back to the runtime meant rewriting it.
- [Prototype](targets/app/prototype.md) and the [mde-runtime stack](stacks/mde-runtime.yaml): the runtime keeps its log in `app/logs/runtime.log`, with each request, operation, and refusal (with its code and rule).

2026-10-17 — 0.3.131 — App Class is now Entity Class.

- The concept is renamed [Entity Class](metamodel/design/model/entity-class.md) (`metamodel/design/model/entity-class.md`, formerly `app-class.md`): it holds one entity's functions, for the rules of that entity no condition can say. It still lives in `app/classes/<Entity>.ts`. The [mde-runtime stack](stacks/mde-runtime.yaml)'s key is `entity-classes`.

2026-10-17 — 0.3.130 — App Class, said plainly.

- [App Class](metamodel/design/model/entity-class.md): its description and opening say what it is. It is code the application writes for a business rule too complex for a condition in the design; the design names the function, and the runtime calls it to decide whether a change is allowed. An example of each kind of rule is given.

2026-10-17 — 0.3.129 — Rules the runtime can enforce, App Classes, and the Features the runtime realizes.

- **[Capability Design](metamodel/design/model/capability-design.md) rule kinds:**
  - `precondition` (`when`);
  - `constraint` (`forbid`, with an optional `when`; always without one);
  - **`unique`** (`attributes`: no two records share their values);
  - `code`, which may name its **App Class** function (`method`). Without a `method`, a `code` rule is the application's own code, as before.
- **Conditions compare:** `less`, `atMost`, `greater`, `atLeast`, with a `value` or another attribute of the record (`field`). An optional end date not before the start is `"forbid": { "endDate": { "condition": "less", "field": "startDate" } }`. A comparison holds only when both sides are present. The design writes the condition whenever one can say the rule; `code` is for what none can.
- **Refusals:** a broken rule is refused with the refusal its operation's `enforces` gives, naming the rule. A constraint or uniqueness rule holds on every change. An operation may enforce a rule evaluated on another entity.
- **[App Class](metamodel/design/model/entity-class.md)**, a new concept: the application's own functions for what no condition can say. They live in `app/classes/<Entity>.ts`, one exported function per `code` rule, and are called with the record, the input and a context that reads the records and says which entity's operation is running.
- [The design README](metamodel/design/README.md): a Business Rule is compiled into the design's `rules`, no longer "never restated".
- [mde-runtime stack](stacks/mde-runtime.yaml): `app-classes: app/classes`, and the optional Features the runtime realizes (`features`).

2026-10-16 — 0.3.128 — A rule of its own file is designed with the entity it is evaluated on.

- [Capability Design](metamodel/design/model/capability-design.md): a Business Rule with its own file (one that spans entities) is designed in the capability of the entity it is evaluated on (its `entity`). Before, it was the capability of the first entity it applies to, which could put the rule in a capability other than the one whose entity it governs (HR-prototype's assignment commitment applies to Employee first, but is evaluated on ProjectAssignment).

2026-10-16 — 0.3.127 — The design carries the application's meaning, compiled from the requirements (branch `design-json`).

The design is the application's model: the only source the running application (the MDE runtime, and later `/meta`) reads. So it carries what the application shows and enforces, not only how it is built. Requirements and design overlap for now; removing that is a later step, and until then the checks prove they agree.

- **[Capability Design](metamodel/design/model/capability-design.md): "Compiled in, never edited by hand"** replaces "Realizes, never redefines … no descriptions, no rule wording". Each element still names what it realizes, and now carries the meaning compiled from it. A requirement's change reaches the application by regenerating its design.
- **New in the design, and in its [schema](metamodel/design/model/capability-design.schema.json):**
  - an entity's `title`, `plural`, `description`;
  - an attribute's `title`, `description`, `businessType`, and an enum's `values`;
  - a relationship's and an operation's optional `title` and `description`;
  - **`rules`**: each Business Rule once, by its id, with its `title`, `text`, the `entity` it is evaluated on, its `kind` (`precondition` with `when`, `constraint` with `when` and `forbid`, or `code` when no condition can say it), and its `message`. Conditions are the runtime's: a value, or `present`, `absent`, `equals`, `notEquals`, `in`, `notIn`. An operation's `enforces` names the rule by id, not by file;
  - a use case's `title`, `goal`, `steps`, `alternatives`;
  - a page's `title`, `description`, and a dashboard's `measures` (`title`, `entity`, `aggregate`, `attribute`, `where`, `by`).
- **[Authorization](metamodel/design/model/authorization.md)** has `roles`: each role's `title`, `description`, and `reads: all`, compiled from the Roles.
- **[Complete design in JSON](features/application-design/complete-design-json.md):**
  - `design-complete` also requires every Business Rule to be designed, once;
  - a new `design-meaning` check: each attribute carries its requirement's business type and values, and each rule its requirement's name, on a designed entity;
  - `design-realizes` checks that every rule an operation enforces is designed;
  - the audit asks whether the compiled meaning is faithful.
- [Business Rule](metamodel/requirements/behavior/business-rule.md): its design carries it compiled, instead of "no design restates it".
- Step vocabulary ([steps.mjs](verification/steps.mjs)): the `rule` concept for "must be designed", and two new steps. The Authorization comparison ignores `roles`.

Upgrading: an existing design is no longer valid until it is regenerated with the new fields.

2026-10-16 — 0.3.126 — `mde verify` does not start the audit; `mde audit` answers the `ask` Checks.

- **[`mde verify`](commands/verify.md), said to the agent, runs the tool, fixes, and reports; it no longer starts an audit.** The audit stays its own command, [`mde audit`](commands/audit.md), run when the user asks for it or the Strategy calls for it (Controlled: at the end of each stage; Guided: when the user asks, and before a release). The report states the audit's state as the Evidence shows it. Before, saying `mde verify` also started a second agent's audit, which made it much slower than the tool run from a terminal.
- **[`mde audit`](commands/audit.md) also judges the Target's `ask` Checks** and records each verdict in `evidence/checks/answers.json` (`verdict`, `reasons`, `witness`, `by`, `at`); one that does not hold is a Finding. Before, nothing wrote those answers, so an `ask` Check stayed missing after an audit.
- Controlled names `mde audit` for its stage-end audit; the [Targets README](targets/README.md) says the audit is its own command.

2026-10-16 — 0.3.125 — Every Check has a route, and every Evidence row is measured by the Features' checks (branch `design-json`).

Step 5 of feature-based verification (MDE's `work/current/feature-verification-proposal.md`): no rule is left in the tools. Every Verify item of every Feature says how it is proved, and every row of the Evidence Package takes its result from the Checks that measure it.

- **Every Check has a route** (104): 62 `check` (steps), 12 `lint`, 7 `test`, 23 `ask`; none unproved.
- **The step vocabulary** grows to three files: [steps.mjs](verification/steps.mjs) (the design, Features, use cases, the database), [specs-steps.mjs](verification/specs-steps.mjs) (the requirements, the architecture, OKF compliance, the diagrams, the page set, the guides, the architecture audit), and [run-steps.mjs](verification/run-steps.mjs) (the scripts, start and health, readiness logs, configuration keys, migrations and seed, storage read back by tests, what is built and tested, screenshots, scenarios, the stack's dependencies, where the pages read). A step may now say a row is missing (nothing to check yet), present (there, nothing measured), skipped, its count, and the file it reports on.
- **What reads source is the application's linter's** (`lint`, 12): slices and layers, one logger, no placeholders, operation markers, the API base from configuration, imports declared, reuse, no port or secret in source, the frontend reading the application's own API, routes marked for every operation, each model declared once. The application tags each rule with the Check it enforces (`mde:<check>`) and writes its report as SARIF to `evidence/tests/lint.sarif` from an `mde:lint` script; a Check with no report, or no rule tagged for it, is missing. A suppressed finding is said, not failed.
- **What a run must show is a test's** (`test`, 7): one-command start from a fresh clone, refusals naming the rule, endpoints live, failure-path tests, operations performed through pages, use cases walked in the browser: a passing scenario tagged `@feature:<feature>/<check>`.
- **What needs judgment is the agent's** (`ask`, 23), recorded with its reasons in `evidence/checks/answers.json` (`{ "<feature>/<check>": { "verdict": "holds", "reasons": "…", "by": "…", "at": "…" } }`); unanswered, it is missing.
- **A test, lint, or ask Check may carry Given lines**: when one does not hold (no user interface, no backend), it does not apply.
- **New**: the [OKF compliance](features/business-requirements/okf-compliance.md) Feature (one Check per output); Verify items for the Requirements diagrams, Physical data model, Page set, Documentation, API built and tested, Backend and Frontend exercised, Pages built and tested, Specs on pages, and Architecture audit rows. `rules-proven` now measures the Scenarios row, which is what it asks; `features-implemented-once` measures the Reuse row only.
- Needs tools 0.3.194.
- **For an application:** `mde update`. To prove the `lint` Checks, declare `mde:lint` running the stack's linter with rules tagged `mde:<check>`, writing SARIF to `evidence/tests/lint.sarif`; until then those rows are missing. Record the `ask` Checks' judgments in `evidence/checks/answers.json`.

2026-10-16 — 0.3.124 — The Design, Features, Use cases, and Schema rows are measured by the Features' checks (branch `design-json`).

Step 4 of feature-based verification (MDE's `work/current/feature-verification-proposal.md`): four Evidence rows that `mde verify` measured with its own code are now measured by Checks written as steps in their Features. The rule is written once, in the Feature.

- **Design** row: [Design in Features](features/application-design/design-in-catalog-terms.md)'s `designs-use-catalog`, now `[application-design · check]` (before, it went to persistence-design too): the catalog exists and uses no retired form; each Feature says what it means, how it is realized, and what it applies to; the defaults are Features of the catalog for their kind, none for every operation; each design names the capability of its folder; every Feature and design word applied exists, applies where applied, and takes only its options; delegations name real operations; storage names columns only for attributes.
- **Features** row: [Optional Feature realization](features/application-design/aspect-realization.md) gets its Verify section: `features-known`, `features-allowed`, `features-realized`, `features-current-forms`, and `features-proven` (with a backend: every promise proven on its object by a passing scenario; a promise no scenario proves yet makes the check partial, a failing scenario fails it). `features-marked`, the invocation convention, is `[application-design · lint]`: the application's own linter enforces it, as source is not read by a check.
- **Use cases** row: [Use case](features/business-requirements/use-case.md)'s new `use-cases-real` (each use case names an actor and invokes more than one operation, each one its entity declares), with `design-use-cases` (the Authorization is the one the use cases derive).
- **Schema** row: `design-storage` (every designed entity agrees with the database: tables, columns, types, nullability, primary and foreign keys). The Markdown Storage View is no longer read: the storage is the complete design's (0.3.122).
- **A step may say a failure is short** (`{ short: true, text }`), work not yet done rather than something wrong: a check with only those is partial.
- **What is no longer reported:** the two advisory warnings of the old Design check (a catalog Feature nothing applies; a Feature applied to every operation that changes something), and the "promises proven" count beside the Features row. The Features report is the checks report, `evidence/checks/feature-checks.md`.
- Needs tools 0.3.193.
- **For an application:** `mde update`; a design still in the older form (only what differs from the defaults, or a Markdown Storage View) fails the complete-design checks, and is regenerated as 0.3.122 says.

2026-10-16 — 0.3.123 — A Check says its Target and how it is proved; checks are written as steps (branch `design-json`).

Step 2 of feature-based verification (MDE's `work/current/feature-verification-proposal.md`): a check is written once, in its Feature, and run by the tools from there.

- **A Verify item says its Target and its route**, after its id: ``- `design-storage` [persistence-design · check] Question?``. The route is how it is proved: `check` (by its steps), `test` (a tagged scenario), `lint`, or `ask` (the agent's judgment); an item with no route is **unproved**. `compile-targets` puts a tagged item in its own Target only, never in every Target the Feature impacts, and warns about a Target the Feature does not impact, an unknown route, or a `check` with no steps. The catalogue carries each Check's `target`, `route`, and `steps`.
- **A `check` is written as steps, Gherkin-like**, in an indented block under its item: `Given …` states when it applies (not applicable otherwise), `Then …` / `And …` what must hold, as must-sentences whose backticked words are Meta-model terms. A short `check js` block is the escape hatch.
- **The step vocabulary**, [verification/steps.mjs](verification/steps.mjs): each phrase defined once, with `{placeholders}`, over the facts (the requirements, the design, the page set, the Authorization, the database's catalog; never source code), returning its failures as plain sentences. The first phrases cover the complete design.
- **[Complete design in JSON](features/application-design/complete-design-json.md)'s seven Checks** are the first written as steps, in application-design, persistence-design, and ui-design. Every other Check is unproved until it is given a route.
- The application-design Target has a `feature-checks` Evidence row.
- Needs tools 0.3.192 (`mde check`, and `mde verify` runs the checks).
- **For an application:** `mde update` brings the step vocabulary and the recompiled Targets; `mde check` runs the checks. Nothing to change in the application.

2026-10-16 — 0.3.122 — The design is complete and concrete, in JSON (branch `design-json`).

The first step of feature-based verification (MDE's `work/current/feature-verification-proposal.md`): the design holds, in JSON, everything verification reads, so checks can be written against it instead of in the tools.

- **[Capability Design](metamodel/design/model/capability-design.md)** is the complete, concrete design of a capability, valid against the new [capability-design.schema.json](metamodel/design/model/capability-design.schema.json): every entity as stored (table; each attribute's column, type, nullability, key; relationships with their foreign-key column and `onDelete`; `extra` columns; `label`; `states` with transitions), every operation as carried out (by its camelCase name: `inputs`, `outputs`, `writes`, `calls`, `locks`, `enforces` with `where` and the `refusal`, `failures`, a `why` where needed), every use case (`actors`, `operations`, `pages`), and every page of the page set (route, kind, entity or use case, roles, fields, actions, links). Each element's `realizes` links the requirement, never reworded. Before, `design.json` held only what differed from the defaults.
- **[Entity Design](metamodel/design/model/entity-design.md) Markdown is retired:** an operation's design, and its reason, are in the Capability Design's `operations`.
- **New build Feature [Complete design in JSON](features/application-design/complete-design-json.md)** (application-design, persistence-design, ui-design), with seven Verify checks; [Design in Features](features/application-design/design-in-catalog-terms.md), the [design README](metamodel/design/README.md), the [Data Model](metamodel/design/model/data-model.md), the [UI conventions](architecture/ui.md), and the application-design and UI design Targets' Outputs follow.
- Needs tools 0.3.191, whose Design check reads the complete design.
- **For an application:** regenerate the design. For each capability, write its complete `specs/design/capabilities/<capability>/design.json` from the requirements, the architecture, the existing design (keep its decisions: Features, locks, storage names, page-set pages), and the migrations as they stand; name operations in camelCase, as the requirements' operations are read; move each Entity Design file's content into its `operations` and delete the file; check each file against the schema; then run `mde authorization`. Design only: change no requirement, migration, or code. Where the requirements, the existing design, and the code disagree, the design follows the requirements, and the disagreement is a Finding.

2026-10-15 — 0.3.121 — `db:create` creates the login too, on a server the project does not own.

- **[Runnable migrate/seed](features/persistence/runnable-migrate-seed.md)**: on a local or shared PostgreSQL (not the project's own container), `db:create` creates the configured login when it is missing, with the configured password and the right to create databases, and makes it the owner of the database it creates. It connects for that step only with administrator credentials from optional `.env` settings, `DB_ADMIN_USER` and `DB_ADMIN_PASSWORD`; the application always runs as the configured login. An existing login or its password is never changed. Without administrator credentials and with the login missing, it stops and prints the statement to run. Before, switching from the project's container to a local server left creating the login to the user by hand.
- **For an application:** `db:create` gains the login step, and `.env.example` documents `DB_ADMIN_USER` and `DB_ADMIN_PASSWORD`, empty by default.

2026-10-15 — 0.3.120 — Enhanced use case, a preview Feature; a release can switch a Feature off.

- **[Enhanced use case](features/business-requirements/enhanced-use-case.md)** (`status: preview`), in the business-requirements and Prototype Targets, on trial in this release. A Flow step is one business interaction (the actor acts, the system responds) and lists, indented under it, the operations it runs, in the Invoked Entity Operations line form; Invoked Entity Operations is then read from the steps, not written. A pause is a `**Waits**` step naming its business event, actor, and deadline. Outcome names each ending (`- **Assigned** — …`); each alternative names the step it branches from and where it ends (`- **At 3, …** — … → back to 3, or **Refused**.`); Related Use Cases may say `Preceded by X, outcome **Prepared**`. The prototype's wizard follows the steps exactly. From the proposal in `work/current/use-case-revision-proposal.md`.
- **A Feature's `status`**, a product-level switch per release: `preview` ships it on trial (its Targets mark it "(preview)"); `off` keeps the file but compiles it into no Target. To drop a preview for good, delete its file and recompile.
- **For an application:** use cases written or changed from now on take the enhanced form; those written before keep working, and move to it when next changed.

2026-10-15 — 0.3.119 — Every entity declares its Display label again.

- **[Entity](metamodel/requirements/model/entity.md): `**Display label:** fullName`**, a line under the Attributes table naming the attribute people recognize a record by (or several, `firstName lastName`), in lists, lookups, and wherever a related record is shown. It is the record's business-facing identity: never the technical id, and a code or number only when people really know the record by it. It was the `display-label` property role of the entity model until the Feature cleanup of 0.3.x dropped it; [related-entity display](features/web-ui/reference-display.md) kept referring to it.
- **[business-requirements](features/business-requirements/entity.md)**: every entity has one; an entity with no attribute people would recognize gets one (a name, a title) rather than being labelled by its id. `mde verify` (Entity model row) and the audit check it.
- The MDE runtime labels records by it (lists, references, the prototype's pickers); without one it still guesses.
- **For an application:** add `**Display label:** …` under each entity's Attributes table; until then the Entity model row reports it.

2026-10-14 — 0.3.118 — A prototype's requirements and UI design meet the same Targets as any Strategy.

- **[Prototyping Strategy](strategy/prototype.md)**: its Targets are the business requirements and the UI design, as in every Strategy, and the Prototype Target (`targets: [business-requirements, ui-design, prototype]`; before, `[prototype, business-requirements]`). What the user approves in a prototype is what the build starts from. No other Target is required, on the runtime or on a full stack: not the architecture, application, API, or persistence design, nor the API, server, persistence, testing, Evidence, documentation, or deployment.
- **"Working light" is gone**: it told the agent to stay at a high conceptual level and elaborate only as far as a step needed, so a prototype's roles had no Critical Success Factors and no dashboards. Now each step is shown at the level the user can judge, but what is written meets its Target: every role with its Critical Success Factors, the pages as the UI design asks. What the step does not need yet is assumed and recorded as a Question, not left out.
- **[Prototype](features/prototype/prototype.md), step 3**: the page set as the UI design Target asks, each role's landing page its dashboard, one panel per Critical Success Factor.
- [`mde-runtime`](stacks/mde-runtime.yaml) lists the same Targets.
- **For an application:** a prototype's `work/targets.json` adds `ui-design`; roles that own outcomes get their Critical Success Factors, and the page set their dashboards.

2026-10-14 — 0.3.117 — A prototype has its own stack: `mde-runtime`.

- **[`mde-runtime`](stacks/mde-runtime.yaml)**, a new stack: the MDE runtime and JSON data, no backend code, database, or container; React pages for step 4 only. Its Targets: business-requirements and prototype. The [Prototyping Strategy](strategy/prototype.md) runs on it by default.
- **A full stack already recorded is the build's, not the prototype's** ([Prototyping Strategy](strategy/prototype.md)): a stack such as `nest-carbon` in the architecture overview says what the application will be built on; the prototype still runs on `mde-runtime`, its step 4 pages taking that stack's frontend and UI profile. A prototype is built on a full stack only when the user says so for this prototype, recorded in the Goal; on `mde-runtime` nothing backend is installed and no migrations are written. Before, an agent read a stack chosen at creation as the user choosing a full-stack prototype, and installed NestJS and PostgreSQL.
- [Stacks](stacks/README.md) lists it; [Transition from Prototype](strategy/guided.md#transition-from-prototype): a prototype on `mde-runtime` selects its full stack there.
- **For an application:** a prototype whose Goal "retains" a full stack without the user having asked for a full-stack prototype goes back to the MDE runtime: the recorded stack stays as the build's, its Targets are the Prototyping Strategy's, and `.env` says `SERVER_SOURCE=runtime`.

2026-10-14 — 0.3.116 — A prototype's pages carry into the build: one data-access module.

- **[Prototype](features/prototype/prototype.md), step 4:** the generated pages never call the runtime themselves; every call goes through one data-access module of the frontend, which alone knows the runtime's paths, `folder`, and role headers, and `.env` says `SERVER_SOURCE=runtime`. The build replaces that module with one calling `API_BASE`, and the pages stay. Audited.
- **[Configured data sources](features/prototyping/data-source-switch.md)** said "a real backend is the normal source, prototype included", against the [Prototyping Strategy](strategy/prototype.md)'s default (the MDE runtime and JSON data). Now: the runtime is a prototype's default source, the application's own backend the build's; switching changes `.env` and the one module, never the pages. The other prototyping Features' Applicability ([guided workflows](features/prototyping/guided-workflows.md), [sample data](features/prototyping/model-derived-data-pipeline.md), [role switcher](features/prototyping/role-switcher.md)) says the same.
- **[Configuration](features/server/env-contract.md):** one naming for the source: `SERVER_SOURCE` picks it; with `runtime`, the module reads `MDE_RUNTIME_URL` and `MDE_PROJECT`, which the Workbench sets, so they are not written in `.env`.
- **[Transition from Prototype](strategy/guided.md#transition-from-prototype)** assesses the two things the runtime stands in for: data (replace the module, `SERVER_SOURCE=api`; a page calling the runtime itself is a gap) and identity (the runtime trusts `x-role` and `x-actor`; the build resolves the principal at the server's boundary and enforces Authorization there).
- Recompiled: the Prototype, Web UI, and Dev setup Targets and their audits.
- **For an application:** a prototype whose pages call the runtime directly moves those calls into one data-access module, and `.env` declares `SERVER_SOURCE=runtime`.

2026-10-14 — 0.3.115 — Changing the Strategy, in any direction.

- **[Changing the Strategy](metamodel/work/progress/strategy.md#changing-the-strategy)**: the user says so in plain words; there is no command. The agent records it in the Goal's front matter and *Strategy* section and in Current Work's link together, and logs it in Status; proposes the Goal's Targets anew (in `work/targets.json`, added ones `{ "*": {} }`, dropped ones `leftOut` with the reason, records of work done kept); and brings the work up to the new rigor. Stricter: from Prototype, Guided's transition assessment; to Controlled, a full verify and an audit of every completed Target not verified or audited since its completion, before the next stage. Looser: nothing redone, the gates relax from now on.
- [Goal](metamodel/work/progress/goal.md#keeping-the-goal-in-step) and the [bootstrap](bootstrap.md) point to it; before, only Prototype to Guided or Controlled was described.

2026-10-14 — 0.3.114 — A faster, shorter loop.

From the agents' last sessions: each `mde verify --target` rebuilt and re-ran every test (about two minutes), agents fixed one item per run (nine rounds for one Target), stopped after each slice, and read the whole CHANGELOG.

- **[How a stage runs](strategy/guided.md#how-a-stage-runs)** and the [bootstrap](bootstrap.md): fix everything a run reports, then verify once more, never one item per run; each failure gets one fix: one marked *same as the last run* is a Finding, never another round. Work in whole pieces (a file written whole, not a fragment per step). Existing code that disagrees with the Method is what changes. Carry the stage through until its Targets are completed or a Question or Finding blocks them; do not stop to report after each piece.
- **What to read** ([bootstrap](bootstrap.md)): every file read is paid for on every later step; never read `method/CHANGELOG.md` whole.
- **[`mde update`](commands/update.md)**: read the entries `mde update-app` prints, or `mde changes` (after the reconciled version), not the whole CHANGELOG.
- **[`mde verify`](commands/verify.md)** in the loop: no rebuild when the sources are unchanged; only the Targets' own suites when declared; repeats marked.
- **[Runtime scripts](features/server/app-runtime-scripts.md)**: optional `mde:test:api`, `mde:test:ui`, `mde:test:unit`, one suite each; no role reinstalls dependencies on its own.
- **For an application:** declare `mde:test:api` and `mde:test:ui` (and `mde:test:unit` when it has unit tests), each running one suite and leaving its raw results as `mde:test` does; drop any reinstall from `mde:build`, `mde:test`, and `mde:start`.

2026-10-13 — 0.3.112 — `work/targets.json` is a record per Target and scope.

- **[Work Targets](metamodel/work/progress/targets.md)** is a log of the work: the first level is the Target, the second a scope of its work (`*` for the whole Goal, a capability for a slice, or one requirement such as `use-case:<name>` or `page:<name>`), and the value that scope's record: `started`, `completed`, `verified`, `audited` (dates), `waived`, `delayed` (until when, and why), or `leftOut` (on `*`). No more `targets`, `leftOut`, `scope`, and `slices` at the top, nor a slice's `stage`: a Target is **later** until a record is started, **in progress** while one is started and not completed (what `mde verify --current` checks), and **completed** when every started record is; stale when its `verified` or `audited` is older than its `completed`. `delayed` replaces `deferred`; waivers sit on the Target's record.
- **The Goal's scope goes back to `work/goal.md`**'s front matter (`scope: capabilities: [...]`), [Goal](metamodel/work/progress/goal.md).
- The agent sets `started` as a Target's work on a scope begins, and `completed` when it is done and passes: [bootstrap](bootstrap.md), [How a stage runs](strategy/guided.md#how-a-stage-runs), [`mde proceed`](commands/proceed.md) (a new slice is a new record; no stage to move), [Architecture](strategy/stages/architecture.md) (the Goal's Targets listed, `{ "*": {} }` until started). `mde verify` writes `verified`, the audit `audited` ([`mde verify`](commands/verify.md), [`mde audit`](commands/audit.md)).
- Also in [Current Work](metamodel/work/progress/current-work.md), [Strategy](metamodel/work/progress/strategy.md), the [Evidence Package](metamodel/evidence/evidence-package.md), [Coverage](metamodel/evidence/coverage.md), and [running the tests](features/testing/running-the-tests.md).
- **For an application:** `mde update` converts `work/targets.json` from its first shape (or from before the file), moving the Goal's scope back to `work/goal.md`. A Target reached under the old stage is started, not completed: mark it completed when `mde verify --current` passes for it.

2026-10-13 — 0.3.111 — The loop verifies what is in progress, without naming it.

- **`mde verify --current`** is the loop's command, in the [bootstrap](bootstrap.md), [How a stage runs](strategy/guided.md#how-a-stage-runs), every stage page, [Prototype](strategy/prototype.md), [Strategy](metamodel/work/progress/strategy.md), [Work Targets](metamodel/work/progress/targets.md), [`mde verify`](commands/verify.md), and [`mde proceed`](commands/proceed.md): it verifies every Target in progress in the current slice, as `work/targets.json` says (its stage reached, not yet completed), so the agent never names them. `--target <id>` stays, for one Target, completed or not; [`mde update`](commands/update.md) uses it for the Targets a Method change affects.

2026-10-13 — 0.3.110 — Only `mde verify` writes the Evidence.

- **[Bootstrap](bootstrap.md)**, [`mde verify`](commands/verify.md), and the [Evidence Package](metamodel/evidence/evidence-package.md): only `mde verify` writes `evidence/README.md` and `package.json`. The agent never writes or edits them, not even to record what its `--target` runs found: those go in Status. A package `mde verify` did not write as it is (no fingerprint, or edited since) is refused as Evidence. An agent on professional had written its own `package.json` ("produced by: mde verify (agent)"), in a shape the tool never writes.

2026-10-13 — 0.3.109 — `mde update`: the agent updates the Method and brings the application in line.

- **[`mde update`](commands/update.md)**, a command said to the agent: it runs `mde update-app` itself, merges the files the application changed (with MDE's versions saved beside the report), reads the CHANGELOG from the version last reconciled, brings the Specs, App, and Work in line with each change, verifying the affected Targets in the loop, and records in Status the version now reconciled. A change that needs the user is a Question; it never changes the Goal, Strategy, or approved stages on its own. Before, the tool printed a prompt for the user to copy into their AI.
- The [bootstrap](bootstrap.md), the Method [README](README.md), and [Current Work](metamodel/work/progress/current-work.md) name it; the CHANGELOG is read during an update, from the version last reconciled.

2026-10-13 — 0.3.108 — The agent verifies its own work, in every Strategy; it never asks the user to run verify.

- **[Bootstrap](bootstrap.md)**: a rule of its own, *Verify your own work, in every Strategy*: each time a Target's output is produced or changed, the agent runs `mde verify --target <id>` itself, fixes what it reports, and verifies again; it never asks the user to run `mde verify`, or any check, test, or build it can run. Only when its environment cannot run commands does it say so. Its item 5 had told Guided agents to verify "at the activity its Strategy requires" and "not turn every work step into a verification gate", the opposite of the loop; an agent on 0.3.105 asked the user to run verify.
- **"Delayed verification" now means the whole, not the loop:** the [Strategy](metamodel/work/progress/strategy.md)'s `verification` decides when the whole is verified and audited, never whether the agent checks its own work. Said so in [Guided](strategy/guided.md) (its description and body), Controlled, [Prototype](strategy/prototype.md) (its Targets are verified in the loop too), the Testing stage, the [Goal](metamodel/work/progress/goal.md) example, the Method [README](README.md), [`mde verify`](commands/verify.md), and [`mde proceed`](commands/proceed.md).
- **Every stage page** ends with *Verify in the loop*, where the agent reads it during the stage.

2026-10-13 — 0.3.107 — Industry patterns as the catalog now is: common models by subject, patterns that select from them.

- **[Industry patterns](features/business-requirements/industry-patterns.md):** the catalog is a canonical model of common business models organized by subject (`model/subjects/`), and industry patterns that select from it, each naming the *concepts applications typically add*. The agent takes the common concepts a pattern selects from their subject pages (recognizing them by *Also known as* and *In industries*, not copying every industry's attributes), maps a subject to the application's capabilities and its concepts to ABEs, and adds what the business needs beyond the common model in its own Specs, specializing the canonical concept named. A relationship the catalog marks `review` is a question to decide, not a given. The pattern examples name today's patterns (equipment service, crane rental orchestration, professional services); the catalog's own `AGENTS.md` (*Using the catalog*) has the detail.
- **[Domain](metamodel/requirements/model/domain.md):** its *Industry patterns* section records the common concepts taken, what was added beyond them, and what was left out.

2026-10-12 — 0.3.106 — The Features report is generated; the reuse Feature no longer points at a retired proposal.

- **`scripts/features-report.mjs`**, run by `compile-targets.mjs`: MDE's `docs/features-report.md`, every build Feature by its primary Target with a one-line abstract, the other Targets it impacts, and its Checks, then the optional Features, linked to their files. It was written by hand once, and had gone stale (retired Features listed, every link broken); now it is regenerated with the Targets. It is written only where the Method sits beside MDE's `docs/`, never in an application's copy.
- **[Engineering for reuse](features/server/engineering-for-reuse.md)** no longer refers to `docs/engineering-for-reuse.md`, a proposal built on what the Method has since retired (`implementedBy`, guard rules, the Test Vocabulary); it is archived.

2026-10-12 — 0.3.105 — Each output judged on its own Target; OKF compliance verified; verification in the agent's loop.

- **On the output, not the source.** Code is judged against the architecture on the Target that produced the code. [Conformance](features/architecture/conformance.md) impacts the server, and a new [architecture conformance](features/web-ui/architecture-conformance.md) the web UI: their Audit Reports carry a *Conformance* section, one row per decision the output realizes (where, how checked, conforms or violates), with the code's dependency diagram ([Audit Report](metamodel/evidence/audit-report.md)). The [Architecture Audit](metamodel/evidence/architecture-audit.md) judges each decision as written (resolved, traceable, consistent), never the code, so the architecture can be completed at its own stage. The [Diagrams](features/architecture/diagrams.md) audit judges the diagrams against the decisions; whether the code matches them is the server's and the web UI's.
- **Diagrams by output.** The one Diagrams row is now a row per Target: *Requirements diagrams* (business-requirements), *Architecture diagrams* (architecture), *Navigation diagram* (ui-design, from a new [navigation diagram](features/ui-design/navigation-diagram.md) Feature), *Physical data model* (persistence-design). An architecture is no longer short for a navigation diagram Design has yet to draw.
- **OKF compliance** ([OKF profile](metamodel/okf.md), *Verification*): `mde verify` proves the script part per output, a row each on business-requirements, architecture, and application-design: front matter naming a concept type the Meta-model defines (a folder's `README.md` defines the folder's type), the reserved `index.md` and `log.md`, no sequential identifiers, links that resolve.
- **Generate, verify, fix** ([How a stage runs](strategy/guided.md#how-a-stage-runs), [`mde verify`](commands/verify.md), [`mde proceed`](commands/proceed.md), [Work Targets](metamodel/work/progress/targets.md), [bootstrap](bootstrap.md)): each time a Target's output is produced or changed, the agent verifies that Target (`mde verify --target <id>`), fixes, and verifies again until it passes; the same failure after a fix is a Finding. `completedAt` is set only when the Target passes. The whole verification and the audit stay when the Strategy says.

2026-10-11 — 0.3.104 — The work's Targets in one file, `work/targets.json`, with dates; only completed Targets are graded.

- **[Work Targets](metamodel/work/progress/targets.md)** (new): `work/targets.json` holds the Goal's `targets`, `leftOut` (each with its reason), and `scope`; its `slices` (vertical slices, the last the current one), each with its `scope` (capabilities, use cases), its `stage`, what it `deferred`, and, for each Target, three dates: `completedAt` (the agent, when its work in the slice is done), `verifiedAt` (`mde verify`, when all its evidence passes after completion), `auditedAt` (`mde audit`, when a second agent has judged it); and the user's `waived`. Dates, never statuses: whether a Target passes stays the Evidence's.
- **Phase aware.** A completed Target is graded; one whose stage is reached but not completed is *in progress*, measured and shown, never counted in the verdict; a verification or audit older than the completion is stale (*not verified since*, *not audited since*). [`mde verify`](commands/verify.md) grades only completed Targets; [`mde audit`](commands/audit.md), without a scope, audits the completed Targets whose audit is missing or stale, within the slice's scope; [`mde proceed`](commands/proceed.md) sets `completedAt`, moves the slice's `stage`, says each Target's dates before approval, and adds a slice when the user starts the next. A Target in progress had been graded as failed as soon as its stage was reached (proServices, at Frontend with the Backend begun but not done).
- **Moved:** [Goal](metamodel/work/progress/goal.md) front matter keeps only `strategy` (its `targets`, `leftOut`, `scope` are in `work/targets.json`); [Current Work](metamodel/work/progress/current-work.md) no longer has `stage`; `work/current/scope.json` (deferrals and waivers) is retired. [Strategy](metamodel/work/progress/strategy.md), [Coverage](metamodel/evidence/coverage.md), the [Evidence Package](metamodel/evidence/evidence-package.md) (an *in progress* state), the [bootstrap](bootstrap.md), [Guided](strategy/guided.md), the [architecture stage](strategy/stages/architecture.md), and [running the tests](features/testing/running-the-tests.md) say so. `mde update-app` writes the file from the old places once and removes them.

2026-10-11 — 0.3.103 — Sample data has one place and one shape: `app/data/seed.json`, keyed by entity name.

- **[Meaningful seed data](features/persistence/meaningful-seed-data.md)**, the [application-design](targets/design/application-design.md) Target's outputs, and [Design](metamodel/design/README.md): the sample data is `app/data/seed.json`, an object keyed by entity name exactly as its spec titles it, each a list of records with the entity's attribute names, references by `id`. The runtime and the Workbench's live data read it; the application's own seed loads the same records. Never say the data can be browsed before it is there, in that shape. "The project's sample or seed location" had let an agent write `seed/seed-data.json` keyed `professionals`, `clients`, which nothing reads, and then tell the user to browse it.

2026-10-11 — 0.3.102 — No live data before there is sample data.

- **[Requirements](strategy/stages/requirements.md):** at the end of the stage, the agent points the user to what exists (the Specs, their diagrams, the workflows), never to live data that does not; entities have records only once sample data is written (the Prototype's data step, or the application's seed), which it offers to write if the user wants to see them. An agent had told the user to "try the entities (they have Live data)" at the end of Requirements, with no data.
- **[Entity](metamodel/requirements/model/entity.md):** the runtime runs an entity from its spec once sample data exists for it.

2026-10-11 — 0.3.101 — A check is never met by its shape alone.

- **The rule** ([bootstrap](bootstrap.md), [`mde verify`](commands/verify.md), [`mde audit`](commands/audit.md)): a placeholder file, a stub, an empty handler, or a diagram of what does not exist passes no check; the audit reports it as fake, and it is a Finding against the work. On proServices, four capability folders each holding one line (`export const capability='…'`) had been added to pass Slices and layers.
- **Slices and layers** (`layers-kept`, [capability vertical slices](features/server/capability-vertical-slices.md)): each capability's folder holds its slice, a route, a service, and a repository, each real code naming the capability's entities.

2026-10-11 — 0.3.100 — `mde audit` audits every Target in scope, not only the architecture.

- **[`mde audit`](commands/audit.md)** says it plainly: the audit covers every Target the Goal keeps whose stage is reached, one Audit Report each (`evidence/audit/<target>.md`), named before starting; the architecture's decisions are one part of it (`evidence/audit/architecture.md`). A Target skipped is reported, never silent. Agents had read it as the architecture audit alone.

2026-10-11 — 0.3.99 — The Evidence Package's rows are defined by the Targets; Schema is the Specs against the database.

- **Each Target has an `## Evidence` table**: the rows of the [Evidence Package](metamodel/evidence/evidence-package.md) it owns, each with its id, its title, what it proves, and the condition it needs. `scripts/compile-targets.mjs` carries it into `targets/catalogue.json` (`evidence`). The tools measure a row by its id and take its words and its Target from the Method, no longer from their own code.
- **Storage tested** is a row of its own (the persistence Target): each entity's writes read back from the database by a passing test. The **Schema** row is the Specs (entities and their storage design) against the migrated database, and nothing else; [readable test data](features/testing/readable-test-data.md)'s `storage-checked` is measured by Storage tested.

2026-10-10 — 0.3.98 — The commands are text, `mde <command>`, in every agent.

- **No slash commands.** The [bootstrap](bootstrap.md) names the commands as the user types them to the agent, in any agent: `mde proceed`, `mde verify`, `mde audit`, `mde review`, `mde release`. Slash forms are gone: Codex refuses a project's `/verify`, and Claude Code's own `/verify` is another skill.

2026-10-10 — 0.3.97 — What a script can prove, Target by Target: Requirements, Architecture, Server, Run the application, Development setup.

The Requirements stage had no script Check at all, and Architecture only its diagrams; most of Server's Checks were never run. Each Check below is measured by its own row of `mde verify`; whether the content is right stays the audit's.

- **Business requirements:** Entity placement ([ABE](features/business-requirements/abe.md)), Entity model and Operations used ([Entity](features/business-requirements/entity.md)), Use case references ([Use Case](features/business-requirements/use-case.md)), Roles ([Role](features/business-requirements/role.md)), Business rules ([Business Rule](features/business-requirements/business-rule.md)), Capabilities ([Capability](features/business-requirements/capability.md)), Domain and Requirement links ([Domain](features/business-requirements/domain.md)).
- **Architecture:** Architecture overview (a stack of the Method, Targets that exist, no placeholder) and Architecture decisions (none an empty heading).
- **Server:** Slices and layers, Logging, Stack conformance, No placeholders; `slices-live` is measured by Live slices (the API suite's captured server log), `operations-marked` by Operation markers (not applicable while traceability is off).
- **Run the application** now holds the Features that are about running it, moved from Server: [runtime scripts](features/server/app-runtime-scripts.md) (Runtime scripts), the [start contract](features/server/app-start-contract.md) (Start and health: `mde:start` leaves `evidence/tests/logs/start.log`, `mde:health` its answer in `health.log`; `mde verify` reads them and starts nothing), [standard operations](features/server/standard-root-operations.md), and [base-path routing](features/web-ui/base-path-routing.md) (Base path). `build-log-present` and `test-log-present` are measured by the Build and Tests rows; they were never run.
- **Development setup** holds the [configuration contract](features/server/env-contract.md) (Configuration: every `.env` key in `.env.example`, `.env` not tracked, no port or secret in source); `readiness-logs-present` and `imports-declared` are measured by Readiness logs and Imports declared.

2026-10-10 — 0.3.96 — `mde audit`: the audit is its own command, run by a second agent.

No audit had ever run: `mde verify` asked "a second agent, a fresh session" to audit, which the agent doing the work cannot open, so it ran the `mde verify` tool and stopped.

- **New [`mde audit`](commands/audit.md)**, said to the agent: it starts a sub-agent to audit, when its tool can, and keeps out of its judgment; otherwise it asks the user to open a new session and say `mde audit` there. The second agent judges each Target's Audit concerns and each architecture decision, by reading the Specs and driving the running application, and writes the Audit Reports and the Architecture Audit. Tests are claims; it judges their honesty. Then `mde verify` counts them.
- **[`mde verify`](commands/verify.md)** runs the tool, then hands the audit to `mde audit`; until it has run, the Evidence shows it not done.
- **Commands are named as they are said:** `mde proceed`, `mde verify`, `mde audit`, `mde review`, `mde release`, said to the agent (the slash forms only where the agent has them; Codex refuses `/verify`, and Claude Code's own `/verify` is another skill). The [bootstrap](bootstrap.md) says only `mde verify` is also a tool; the others are commands, not tools to look for.

2026-10-10 — 0.3.95 — `use-cases-proven` is measured by the Scenarios row.

- The Check `ui-design-operation-coverage/use-cases-proven` named a "UI row" that no longer exists, so it was never run; it is measured by the Scenarios row (every use case and business rule proven by a scenario).

2026-10-10 — 0.3.94 — No separate design-decisions log: a decision is recorded where it applies.

- **`specs/design/design-decisions.md` is retired**, with the `design-decisions-log` Feature. As a log apart from what it decided, it gathered restatements of the architecture, the catalog, and the requirements.
- **Where a decision goes now** ([Design](metamodel/design/README.md)): a choice across the application is an architecture decision (`specs/architecture/`, judged by the Architecture Audit); a choice about one entity or operation, a line on why in its [Entity Design](metamodel/design/model/entity-design.md); a Feature's realization, the [Design Catalog](metamodel/design/model/design-catalog.md) itself; a choice for one page, its line in the page set (the [UI architecture](architecture/ui.md), page defaulting, `Custom` patterns, the lifecycle control).
- [Current Work](metamodel/work/progress/current-work.md): durable decisions go where they apply, never in a notes file.

2026-10-10 — 0.3.93 — An operation's design has a home again: Entity Design; Features only for reusable behavior.

Since 0.3.62, design was only catalog terms in a JSON capability design, "no prose"; what did not fit had to become a term. Each operation's inputs, transaction and failure behavior had nowhere to go, so designs invented Features to hold them and applied them to every operation (on proServices, 14 Features in 71 applications: 166 promises for six entities). This returns an operation's own design to short prose, as 0.3.59 had it.

- **[Entity Design](metamodel/design/model/entity-design.md) is back**, at the entity's own path under `specs/design/`: one short entry per operation whose realization needs deciding (inputs and outputs, what it records, the operations it calls, its transaction and failure behavior). The [Entity](metamodel/requirements/model/entity.md) points to it.
- **What every operation does the same way** (one transaction, inputs checked against the model, the standard errors) is the architecture's, stated once: not a Feature applied to each operation, and not a catalog default. The [Design Catalog](metamodel/design/model/design-catalog.md) keeps defaults for the application and every entity only; `mde verify` reports an operation default.
- **[Design in Features](features/application-design/design-in-catalog-terms.md)**: a Feature is applied for a reusable behavior with promises worth proving; never invented to hold one operation's design. The "no design prose" rule is gone; the Audit asks for the opposite.
- [Design](metamodel/design/README.md) and the [application-design](targets/design/application-design.md) Target list the Entity Design; persistence names a `<referenced entity>_id` per to-one relationship. The Business Rule's *Design Semantics* section is removed (its enforcement is the implementation's).

2026-10-10 — 0.3.92 — Business rules back with their entities; `guard` retired.

Since 0.3.62 a capability design named a `guard` on each operation, as free text. Designs filled it with the operation's every check (a rule or two, the state it needs, who may run it, its required inputs), one sentence per operation, and each sentence became a "rule" to prove. Rules worked before as requirements in their own right; this returns to that.

- **The design vocabulary has no `guard`.** A design does not restate a business rule on an operation; how a rule is enforced is the implementation's. `mde verify` reports a `guard` left in a design as retired.
- **A [Business Rule](metamodel/requirements/behavior/business-rule.md) stays with its entity** when it can: an entry of the entity's `## Rules` (`- **Team membership** — …`), or of its ABE's Primary Entity's for a rule across the ABE. Only a rule spanning ABEs has its own file, linked from the entities it governs.
- **Each rule has an id** (its name as an id, or its file name): a refusal names it (`error.rule`, [business-rule responses](features/api/business-rule-responses.md)), and its scenarios are tagged `@rule:<id>`, proving it both ways: where it holds, and where it is broken and refused. The Check `readable-test-data/guards-refused` is now `readable-test-data/rules-proven`.
- **Not rules, and kept apart:** who may run an operation is the [Authorization](metamodel/design/model/authorization.md), derived from the use cases; what an input must be is the entity's attributes and `operation-input`; the state an operation needs is its Transitions (`state-machine`). The Business Rule's definition no longer lists authorization.

2026-10-09 — 0.3.91 — Implementation is not the design's: `implementedBy` leaves the Design Catalog.

- **[Design Catalog](metamodel/design/model/design-catalog.md)**: a Feature's entry is its realization, the columns it adds, and its parameters; no `implementedBy`, file, component, or path. The catalog says what the application chose, never where it is built.
- **[Engineering for reuse](features/server/engineering-for-reuse.md)**: implementing each Feature once, in one shared component, is a rule for the server, not a design record; where it lives is the code's. Its Check is renamed `features-implemented-once` (was `terms-implemented-once`): implemented once by the Reuse row, every promise proven by the Features row.
- [Coverage](metamodel/evidence/coverage.md): what is built comes from the implementation map only.

2026-10-09 — 0.3.90 — Input files for the requirements.

- **[Domain](metamodel/requirements/model/domain.md)** gains *Inputs*: the files the user gave at the start (briefs, notes, spreadsheets, screenshots), kept as given in `specs/requirements/inputs/` and listed with links. The agent reads them before writing the requirements; they are source material, not Specs.

2026-10-09 — 0.3.89 — No Test Vocabulary: common phrases, tests as claims, an honesty Audit.

- **The Test Vocabulary is retired.** `metamodel/design/test-vocabulary.md` and the standard phrases (`metamodel/test-vocabulary.json`) are removed; an application keeps no `specs/design/test-vocabulary.json`. [Readable test data](features/testing/readable-test-data.md) asks for common phrases instead: a few plain, generic patterns, each implemented once for every entity, with no list to follow or check. The Check `readable-test-data/vocabulary-steps` is removed.
- **Tags say what a scenario does.** Besides `@<use-case>`, `@<entity>.<operation>`, `@rule:` and `@feature:`: `@refusal` (the tagged operation is proven refused), `@storage` (the scenario reads the stored record back from the database; the Schema row counts it), and, for an end-to-end scenario, `@page:<page>` for each page it uses. [Coverage](metamodel/evidence/coverage.md) reads only tags, never the wording of steps. [End-to-end tests](features/testing/end-to-end-tests.md) and the [testing](targets/app/testing.md) Target's Baseline say the same.
- **Tests are claims, and the Audit judges their honesty.** A passing scenario is the agent's claim that what it names works; it counts as Evidence. The testing Audit asks whether each scenario does what its name and tags say, whether its assertions check the claimed outcome (not a condition always true, a mock, or a control merely present), whether `@storage` and `@refusal` scenarios really read the database and assert the refusal, and whether any step is hollow.

2026-10-09 — 0.3.88 — Design decisions are decisions only.

- **Design decisions log**: `specs/design/design-decisions.md` holds one short entry per decision: the choice, why, and the alternatives set aside. It never restates another Spec (requirements, architecture, the catalog, the capability designs), and it says nothing about implementation: no file paths, components to build, or test notes. The Audit asks it.

2026-10-09 — 0.3.87 — All Targets per architecture.

- **The [Evidence Package](metamodel/evidence/evidence-package.md) includes every Target of the architecture.** The only exclusion is *not part of this strategy*; a Target's `needs` never drop an architecture Target. They apply only when there is no architecture yet.

2026-10-09 — 0.3.86 — A Target the architecture chooses declares its needs.

- **The architecture's choice meets a Target's `needs`.** On the [Evidence Package](metamodel/evidence/evidence-package.md), a Target the architecture lists is no longer left out because the code it needs is not built yet. Before, proServices (PostgreSQL chosen, no `app/` yet) lost persistence and persistence-design as *needs database*.

2026-10-09 — 0.3.85 — Every architectural Target is in the Evidence.

- **Every Target of the architecture is on the [Evidence Package](metamodel/evidence/evidence-package.md).** A Target the Strategy does not keep, or the Goal leaves out (`leftOut`), is named *not part of this strategy* instead of disappearing from the page. Before, a left-out Target (proServices' `deployment`) was missing from the Evidence with no word of why.

2026-10-08 — 0.3.84 — Seed data and migrations in the Evidence; the Aspects and Design Terms retired.

- **Seed data and migrations are measured.** [Runnable migrate/seed](features/persistence/runnable-migrate-seed.md) now requires:
  - the seed reports what it loaded, in `evidence/built/seed.json`: when it ran, and for each entity the rows loaded, rewritten every run;
  - sample data covers every entity of the Specs in the Goal's scope;
  - `migrate.log` and `seed.log` hold the latest run only, ending with its exit.
  
  Two new Checks follow: `migrations-run` and `seed-covers-entities`. The [Evidence Package](metamodel/evidence/evidence-package.md) gains the items **Migrations** and **Seed data** (*19 of 19 entities seeded*), under persistence, with a database.
- **Phase 5 of the unified Feature: the old forms are retired.**
  - The Aspect concept and `metamodel/aspects.json` are removed.
  - The runtime and the Workbench's entity designer read the [optional Feature catalog](optional-features/index.md); its parameters now carry their type, values and default. The runtime's `audit` Feature is `audit-trail`.
  - These are no longer read, and `mde verify` reports each one with the way out (`mde migrate-features`):
    - a requirement's `## Aspects` section and the attribute table's Aspects column;
    - a former Aspect or Design Term name;
    - the catalog's `terms` form and an entity's `terms`;
    - the storage marker `aspect: <name>` (now `feature: <id>`);
    - the tags `@term:` and `@check:` (now `@feature:<id>/<promise>`), and a `term:` deferral.
  - The aliases stay in the optional Features only for `mde migrate-features`.
  - Updated to match: [Feature](metamodel/shared/feature.md), [Design Catalog](metamodel/design/model/design-catalog.md), the requirement concepts, [Data Model](metamodel/design/model/data-model.md), [Coverage](metamodel/evidence/coverage.md), and the Features for applying optional Features and for test tags.

2026-10-08 — 0.3.83 — The Goal records its Strategy and its Targets, and is reviewed whenever either source changes.

- **The [Goal](metamodel/work/progress/goal.md) states its Targets.** Front matter `targets` (the Targets it is held to, or `pending` before the architecture is settled) and `leftOut` (the architecture's Targets it deliberately does not take). Its text gains a *Strategy* section and a *Targets* section, with the date settled and the reason for each Target left out. Tools read the Goal's record; only without one do they derive the Targets from the Strategy and the architecture.
- **Keeping the Goal in step.** The Goal is written before the architecture exists, and both its sources can change after it is written. So the agent reviews `work/goal.md` whenever the Strategy or the architecture changes (another stack, a Target added to or removed from the overview) and proposes the Targets anew, recording them once the user agrees. This is stated:
  - in the [bootstrap](bootstrap.md), step 3;
  - in the [Architecture stage](strategy/stages/architecture.md): bring the Goal in step when the architecture is settled;
  - in [Guided's transition from Prototype](strategy/guided.md#transition-from-prototype);
  - in the [architecture concept](metamodel/architecture/README.md);
  - in [Strategy](metamodel/work/progress/strategy.md).
- **Out of step is visible.** A Goal whose Targets no longer match its Strategy and architecture (one it holds that they no longer give, or one they give that it neither keeps nor leaves out) is shown as out of step on the Evidence page, and in the package's README, until it is reviewed.

2026-10-08 — 0.3.82 — The unified Feature: build Features and optional Features; Aspects and Design Terms become Features.

What `docs/MDE-Unified-Features-Proposal.md` (revision 7, in the MDE repository) proposes, in the Method:

- **One concept, two kinds** ([Feature](metamodel/shared/feature.md)):
  - A **build Feature** (`kind: build`) always applies, through the Targets it is compiled into: everything in `features/`.
  - An **optional Feature** applies only where a Spec applies it, and is never compiled into a Target.
  - Whether an optional Feature is a business need or a technical choice is recorded where it is applied: in the requirements, or in the design. `appliedIn` limits where it may be.
- **The optional Feature catalog**, [optional-features/](optional-features/index.md): the 37 Features of the proposal's section 6 (7 where an Aspect and a Design Term overlapped, 17 former Aspects, 13 former Design Terms).
  - Each Feature has its meaning, parameters, realizations, constraints and promises.
  - The former names are aliases (`softDelete` → `soft-delete`, `concurrency.version` → `optimistic-concurrency`).
  - `scripts/compile-optional-features.mjs` writes `catalog.json` and `index.md`, and fails if an optional Feature leaks into the build. `compile-targets.mjs` runs it.
  - Bookmarks and Annotations move here from `features/web-ui/`, with their guidance.
- **Promise ids.** Every build Feature's Verify Check now begins with an id its author wrote (`` - `page-operations-tested` Is every… ``). The Check's id is `<feature>/<promise>`, and a scenario that proves it is tagged `@feature:<feature>/<promise>`. `targets/catalogue.json` keeps the 0.3.81 positional id as `alias`.
- **Proof per application.** An optional Feature's promises are proven on each object that applies it ([Evidence Package](metamodel/evidence/evidence-package.md)).
- **The design.**
  - The [Design Catalog](metamodel/design/model/design-catalog.md) records the Features the application uses (`features`: realization, `implementedBy`, `adds`) and its own Features, with the defaults.
  - [Capability Designs](metamodel/design/model/capability-design.md) apply `features`.
  - The verbs of an operation (`guard`, `sets`, `delegates`…) and the model properties (`unique`, `index`, `check`, `label`) are the Method's [design vocabulary](metamodel/design/model/design-vocabulary.json), not Features.
  - Older `terms` catalogs are read through the aliases.
- **The requirements.** Entities, use cases and the Domain list `## Features`. An older `## Aspects` is read the same way. The Aspect (`metamodel/aspect.md`, since retired) concept and `aspects.json` stay for migration; the MDE runtime still reads `aspects.json`.
- **Invocation convention** ([Architecture](metamodel/architecture/README.md)). The architecture may declare where each entity's implementation lives and how a Feature call is marked; `mde verify` then checks it.
- **Elsewhere:**
  - [business-requirements](features/business-requirements/aspects.md) and [application-design](features/application-design/aspect-realization.md) teach choosing and realizing optional Features;
  - [Design in Features](features/application-design/design-in-catalog-terms.md), [engineering for reuse](features/server/engineering-for-reuse.md) and [readable test data](features/testing/readable-test-data.md) use Feature ids and `@feature:` tags;
  - the Evidence row is **Features** (it was Design terms);
  - the [bootstrap](bootstrap.md) reads the optional catalog's index, and a Feature's file only once applied.
- **Migration:** `mde migrate-features` (tools 0.3.133) rewrites an application's names, catalog, designs, storage markers and tags.

2026-10-08 — 0.3.81 — Strategy, Targets, and testing: a standard defined once, applied deliberately, verified claim by claim.

The decisions of the Strategy, Targets, and Testing review (`docs/MDE-Strategy-Targets-Testing-Review.md` in the MDE repository), all approved:

- **Strategy owns workflow controls; Targets own quality criteria.** [Strategy](metamodel/work/progress/strategy.md) gains "Who owns what": a Strategy refers to a Target's criteria and never copies them; a Target creates no gate by itself; a Feature contributes Checks without activating a Target.
- **The testing baseline moves into the Testing Target.** A new authored section, [Baseline](targets/app/testing.md#baseline), carried through compile. It covers Behavior, API, UI, Persistence, Security and concurrency, Coverage (80% unless `mde.json` sets another) and Artifacts. Each obligation states the application fact it applies on; one whose condition does not hold is *not applicable*, never passed. Relaxing one that applies is the user's recorded decision.
  - [Guided](strategy/guided.md) and the stage pages (Testing, Backend, Frontend) refer to it and keep only timing, gates, and waivers.
- **Each Check is a claim, reported on its own.** `compile-targets.mjs` gives every Verify Check an id, `<feature>.<n>`, shown in `targets/verification/<target>.md`. `targets/catalogue.json` lists each Target's `checks`: id, text, `needs` (from a leading "With a database:" and the like), and the `mde verify` rows it names (`measures`).
  - The [Evidence Package](metamodel/evidence/evidence-package.md) reports each Check as passed or failed (by the row it names, or by scenarios tagged `@check:<id>`), not run, not applicable, or waived, each with its witness.
  - A not-run Check keeps the Evidence from passing.
  - [Readable test data](features/testing/readable-test-data.md) adds the `@check:<id>` tag.
- **Waivers are the user's, and recorded.** In `work/current/scope.json` under `waived`, by item or Check id, with the reason ([Current Work](metamodel/work/progress/current-work.md), [Strategy: Waivers](metamodel/work/progress/strategy.md#waivers)). A waived box or Check is shown as waived, never as passed. Controlled's release needs every applicable Check passed or waived ([Release](strategy/stages/release.md)).
- **[`/verify`](commands/verify.md)** reports each Check's state and never presents an inapplicable Check, or a waiver, as passed.

2026-10-08 — 0.3.80 — The Goal's contract: scope, Targets, stage; the Evidence page's outline comes from it.

- **[Goal](metamodel/work/progress/goal.md#the-contract-goal-strategy-specs-implementation): the contract, in layers.**
  - The architecture offers the candidate Targets.
  - The Goal sets the scope, the whole application or a slice of capabilities (`scope` in `work/goal.md`), and names its Strategy (`strategy`).
  - The Strategy keeps the Targets that apply.
  - The Specs count the Want; the implementation, measured by `mde verify`, the Have.
- **[Strategy](metamodel/work/progress/strategy.md#which-targets-how-rigorously):** each Strategy's front matter states its Target logic (`targets: architecture`, or a list) and its rigor (`verification: optional | delayed | immediate`).
  - [Prototype](strategy/prototype.md): `[prototype, business-requirements]`, optional.
  - [Guided](strategy/guided.md): architecture, delayed.
  - Controlled: architecture, immediate.
- **[Targets](targets/README.md): each states its `stage` and `needs`** (`ui`, `database`, `backend`, `integration`, `deployment`), read by tools, alongside `applies_when`, which agents read. The compiler carries them into each Target and `catalogue.json`.
- **[Architecture](metamodel/architecture/README.md):** the overview's front matter names the `stack` and its candidate `targets`.
- **[Current Work](metamodel/work/progress/current-work.md):**
  - Its front matter records the `stage` reached.
  - `scope.json` keeps only deferrals within the Goal's scope; the slice is the Goal's.
- **[Evidence Package](metamodel/evidence/evidence-package.md#outline-want-and-have): Outline, Want, and Have.**
  - The boxes come from the Targets the Goal applies, the Wants from the Specs within its scope, the Haves from `mde verify` (the items of `package.json`, by id).
  - Box states: out of scope, later, pending, the result, or out of date.
  - The verdict covers only what's due within the scope.
- **Goals and Strategies** (`docs/goals-and-strategies.md` in the MDE repository) gains the contract, for users.

2026-10-08 — 0.3.79 — A use-case wizard embeds the working page, step by step.

- **[Use-case wizards](features/ui-design/use-case-wizards.md) are rewritten around the application's own pages.**
  - The wizard is a shell (the use case's steps from its Spec, the current step, the subject so far, Back, Next, Cancel) with the current step's real working page embedded in it.
  - The page is embedded as a nested view in embedded mode, without the application's menus. An `<iframe>` is used only for another application's page, on the same origin.
- **Context in, completion out.** The shell gives the page what the step needs through its address, and the page signals when its part is done, with the result. Only then is Next enabled.
- **Forbidden:** sending the user elsewhere to do a step ("Open working page"), and asking the user to type or confirm what a page did (a "Step outcome" box). A page that can't signal completion isn't yet a wizard step; fix the page.
- **The user's words:** steps, goal and outcome as the Spec names them for a person, never operation ids, and no list of operations.
- **Writes and Cancel:**
  - Writes happen where each page makes them.
  - Cancel shows which steps were already saved.
  - A use case whose Spec makes the flow all-or-nothing gathers its inputs and writes in one final step.
- **Tested as walked:** each wizard is walked by an end-to-end scenario through every embedded page, with a screenshot per step.
- The audit questions are rewritten to match.

2026-10-08 — 0.3.78 — The page set is a Design Spec.

- **The agreed page set moves out of Architecture into Design, as a Spec of its own:** `specs/design/page-set.md` (type `design`), no longer a section of `specs/architecture/ui.md`.
  - One line per page: its purpose, its main entity or use case, its roles, and its links.
  - It's what the pages built are measured against, and what the [navigation diagram](metamodel/design/diagrams/navigation-diagram.md) draws.
  - Listed in the [Design area](metamodel/design/README.md).
- The Method's own UI conventions stay in `method/architecture/ui.md`. Only the project's page set moves.
- **Updated:** the [Prototype](features/prototype/prototype.md) Feature (its site-navigation step and audit question), the [Prototype Strategy](strategy/prototype.md), the [Diagrams](features/architecture/diagrams.md) Feature, the [Evidence Package](metamodel/evidence/evidence-package.md), and the prototype docs.

2026-10-08 — 0.3.77 — Where the pages get their data is spelled out, and checked against the code.

- **[env-contract](features/server/env-contract.md): `.env` declares `SERVER_SOURCE` and `API_BASE`.**
  - `SERVER_SOURCE` is `api` (the application's own backend) or `runtime` (the MDE runtime, a prototype only).
  - `API_BASE` is the backend's path prefix, such as `/api`, proxied to `API_PORT`.
  - The frontend reads its data only through `API_BASE`.
  - Once the application has its own backend, `SERVER_SOURCE` is `api`, and no frontend code calls the MDE runtime. The Feature gains a Verify question for this.
- **[data-source-switch](features/prototyping/data-source-switch.md): every page moves to the backend together** when the application gets its own. Never one entity at a time, and no page keeps reading the runtime's sample data behind the backend's back.
- **The inventory of what's built is `evidence/built/inventory.json`** (formerly `evidence/coverage/raw/implementation.json`, which is still read).
  - Each page's data source is found from what its code calls, never written as a constant ([code-coverage-matrix](features/documentation/code-coverage-matrix.md)).
  - Updated in [Coverage](metamodel/evidence/coverage.md), the [Evidence layout](metamodel/evidence/README.md), the [evidence](targets/app/evidence.md) Target and Testing.
- **[Evidence Package](metamodel/evidence/evidence-package.md):** new items **Server source** (Conformance) and **Page set** (the intended pages, recorded in `specs/architecture/ui.md`). Pages built no longer credits a page whose code reaches the runtime.

2026-10-08 — 0.3.76 — The navigation diagram belongs to Design.

- **The [Navigation Diagram](metamodel/design/diagrams/navigation-diagram.md) moves from Architecture to Design.**
  - The concept is now in `metamodel/design/`, and the diagram itself at `specs/design/diagrams/navigation.md`.
  - How a person moves through the pages is interaction design, realized within the UI conventions and the page set the Architecture records.
- **[Diagrams](features/architecture/diagrams.md):**
  - The architecture and interaction diagrams stay with the architecture Target.
  - The navigation diagram rule now compiles into the [UI design](targets/design/ui-design.md) Target (a new *Impact on ui-design*).
- The [index](metamodel/index.md), the Design and Architecture area pages, the Frontend stage, and the Prototype's site-navigation step link to it there.

2026-10-07 — 0.3.75 — A testing baseline in every Strategy; the architecture, interaction and navigation diagrams required.

- **Testing states what every application must prove, in every Strategy.** These are not chosen by risk, and a manual check or smoke test doesn't stand in for any of them:
  - every operation through the API;
  - every page operation in a real browser against the real backend and database, with a screenshot of each step;
  - every create, update and delete checked in the database itself;
  - the page inventory;
  - code exercised, measured against the threshold (80% unless set);
  - the required diagrams.

  "Test what matters for the risk" now applies only beyond this baseline.
- **[Guided](strategy/guided.md): the testing baseline isn't advisory.** Guided delays when it's verified, not whether it's built.
- **Frontend and Backend: done means proven.**
  - A page needs its inventory entry, a passing browser scenario performing every operation it offers (with screenshots), and its place in the navigation diagram.
  - An operation needs its scenario and, for a write, its database check.
- **Features say it in so many words:**
  - [end-to-end-tests](features/testing/end-to-end-tests.md): "Every page operation must be tested in the browser, with screenshots." It applies in every Strategy, with new Verify questions.
  - [readable-test-data](features/testing/readable-test-data.md): "Check every write in the database itself."
  - [coverage-threshold](features/testing/coverage-threshold.md): coverage is always measured.
  - [diagrams](features/architecture/diagrams.md): the three diagrams are required, with a Verify question and a navigation audit question.
- **New concept: [Navigation Diagram](metamodel/design/diagrams/navigation-diagram.md)** (`specs/architecture/diagrams/navigation.md`). It draws the agreed page set as a map: each role's entry, the pages, and the links between them. It's required with a user interface.
  - The Prototype's site-navigation step now draws it.
  - Listed in the [index](metamodel/index.md) and the Architecture area.
- **[Evidence Package](metamodel/evidence/evidence-package.md):**
  - **The verdict counts every item.** Any failed item fails the run, and anything short keeps it from passing.
  - **Some shortfalls are failures:** an untested UI, no screenshots, or an unchecked database.
  - **New item:** Screenshots.
  - **Fingerprinted:** written whole by `mde verify`, never edited by hand.

2026-10-07 — 0.3.74 — Verify, audit, and review: three words, three actors.

- **The terms.** *Verify* is what MDE does by script (`mde verify`). *Audit* is what MDE asks a second agent, a fresh session that did not build the work, to judge. *Review* is kept for the user's decisions (`/review`, the Workbench's Reviews and Annotations).
- **Features have two sections instead of `## Checks`** ([Features](features/README.md#verify-audit-and-review)):
  - `## Verify`: the Checks a script or test run settles. They compile into `targets/verification/<target>.md` for each Target the Feature impacts.
  - `## Audit`: what needs judgment. It compiles into `targets/audit/<target>.md` under the Feature's first Target, with any audit guidance the Feature already had.
  - The 231 existing Checks were sorted: 47 to Verify, 184 to Audit. Most requirements, design and UI questions need judgment.
- **[`/verify`](commands/verify.md) runs both.** First `mde verify`, then an audit by a second agent of the Targets in scope. The audit writes `evidence/audit/<target>.md`. Status reports the verification and the audit separately. The Strategies ([Guided](strategy/guided.md), Controlled, [release](strategy/stages/release.md)), [bootstrap](bootstrap.md) and [Targets](targets/README.md) say the same.
- **Evidence concepts.**
  - New: [Audit Report](metamodel/evidence/audit-report.md) (`evidence/audit/<target>.md`). It gives a verdict, a witness and a fix per concern, ending with *N genuine · M fake · K not-exercised*.
  - Renamed: Architecture Review is now [Architecture Audit](metamodel/evidence/architecture-audit.md) (`evidence/audit/architecture.md`, formerly `evidence/architecture/review.md`). Its Feature is now [evidence-architecture-audit](features/evidence/architecture-audit.md).
  - The Evidence Package's "Reviews" group is now "Audit". Documentation moves to Conformance, since a script counts the guides.
- The "AI review" and "semantic review" wording in Features is now "audit".

2026-10-07 — 0.3.73 — Multi-record sections: a row is found by its data.

- **Standard UI phrases for rows** (test-vocabulary.json). In a section showing many records (a table, a list, cards), a row is found by its record's data: its display label, or the value it shows in a column; never by its position. The phrases cover:
  - the rows a section shows, exactly and in order, or including these;
  - a row's values, by label or by a column's value;
  - no row for a record, and how many rows;
  - pressing a control in a row, and performing an operation through a row;
  - a row's control state.
- **[stable-selectors](features/web-ui/stable-selectors.md):** each row's accessible name carries its record's display label, tables have column headings, and row controls are named for what they do; with a Check for it.
- [end-to-end-tests](features/testing/end-to-end-tests.md) lists the row phrases.

2026-10-07 — 0.3.72 — Tests that look at a section of a page.

- **Standard UI phrases for a section of a page** (test-vocabulary.json). A section is found by its accessible name, the name a person sees ("the Contacts section"), never by a CSS path or its position among `div`s. The phrases check that it:
  - is shown, or not shown;
  - shows, or does not show, a text;
  - shows these field values;
  - lists these records;
  - is empty.

  Further phrases cover a control in a section (shown, hidden, enabled, disabled, selected, expanded), pressing a control within a section, and filling in a section's form.
- **[stable-selectors](features/web-ui/stable-selectors.md):** every section of a page (a panel, a card, a tab, a wizard step, a list) is a named region, a `section` or `role="region"` named by its visible heading or an `aria-label`, with a Check for it.
- [end-to-end-tests](features/testing/end-to-end-tests.md) lists the section phrases.

2026-10-07 — 0.3.71 — Standard test phrases, for the API and the pages; the AI extends them.

- **New metamodel/test-vocabulary.json: the Method's standard test phrases**, the starting vocabulary every application adopts.
  - **API phrases:** create, run an operation, list, two at once, succeeds or rejected, cannot, read back, history, journal, storage.
  - **UI phrases** (`surface: "ui"`), which act through the pages as a person does: signed in, opens a page or a record, starts a use case, fills in, presses, performs an operation on a page, creates on a page, the page shows, lists, says, cannot, and still shows after a reload.
  - Fields and controls are found by their accessible names, and each When step that changes the screen is followed by a screenshot.
- **The AI extends the vocabulary as needed** (Test Vocabulary, [readable-test-data](features/testing/readable-test-data.md)). A new phrase is generic (any entity, any page), states its meaning, and has one implementation; it never renames or duplicates a standard phrase.
- **[end-to-end-tests](features/testing/end-to-end-tests.md)** uses the standard UI phrases.

2026-10-07 — 0.3.70 — Every evidence item counts Have against Want; the page inventory.

- **[Evidence Package](metamodel/evidence/evidence-package.md):** each item states its count, *Have of Want (p%)*, and its report lists the details. Wants come from the Specs and the Method, never from what the application happens to have:
  - the requirements;
  - the Specs' entities, operations and use cases, on the pages the application reports;
  - the diagrams the Method requires;
  - each architecture decision (each leaf section of `specs/architecture/`);
  - the guides that apply.

  Coverage becomes the group **Built and tested**: API built, API tested, Backend exercised, Pages built, Specs on pages, Pages tested, Operations tested through pages, Frontend exercised.
- **Pages, from the application's inventory** ([Coverage](metamodel/evidence/coverage.md)): pages are not designed, so the application reports the pages it generated and the entities, operations and use cases each covers; the Specs want all of theirs on built pages, and tested there.
- **The page inventory** ([code-coverage-matrix](features/documentation/code-coverage-matrix.md)): the application lists every page it generated, with its kind, ABE or use case, file, data source, entities, and operations. Since pages are not designed, this is how the evidence knows what was generated and what is missing.
- **[running-the-tests](features/testing/running-the-tests.md):** after each `mde verify`, every item below its Want is work. Close the gap, or defer it in `scope.json` with a reason; never lower a Want.

2026-10-07 — 0.3.69 — Coverage by surface: is it built, and is it tested? Deferred or missed?

- **One [Coverage](metamodel/evidence/coverage.md) concept**, replacing Implementation Coverage and Test Coverage. It has one report per surface, each answering whether the surface is built and whether it is tested:
  - **API**, `coverage/api.md`: every operation, use case, guard rule and design term the server realizes, then the backend code the tests exercised;
  - **Pages**, `coverage/pages.md`: every page the application lists, built (on the real API) and tested in the browser, its operations, the use cases walked; then the frontend code exercised.
- **Four states per requirement:** tested; built but not tested (a gap in the tests); deferred to a later slice (intentional); missed (in scope, not built, which is a Finding). A requirement a passing test proves is built. Items lead with what is done, as "n of N (p%)".
- **[Current Work](metamodel/work/progress/current-work.md) records scope when the work is sliced:** `work/current/scope.json` names the slice and what it defers, until which slice and why. Without it, everything the Specs state is in scope.
- **The implementation map lists the pages** ([code-coverage-matrix](features/documentation/code-coverage-matrix.md)): each page's file, its data source (`api` or a prototype substitute), its capability, its use cases, and the operations its controls perform.
- **Test Vocabulary:** `surface: "ui"` marks a phrase that acts through the pages, and `{page}` names the page. [end-to-end-tests](features/testing/end-to-end-tests.md) uses both, and leaves the frontend's coverage in `coverage/raw/frontend/`.

2026-10-07 — 0.3.68 — Coverage in two directions, and evidence that says what it found.

- **Coverage has two directions, each its own report:**
  - **Built, Specs → code:** [Implementation Coverage](metamodel/evidence/coverage.md) (renamed from Code Coverage), `coverage/implementation.md`. For each requirement (use case, guard rule, entity operation, design term), the code that builds it, layer by layer. It draws on terms' `implementedBy`, tables in the migrations, and the application's own map, `coverage/raw/implementation.json`, which the [code-coverage-matrix](features/documentation/code-coverage-matrix.md) feature asks the application to write from its code. A requirement nothing shows built is not built.
  - **Tested, tests → app:** [Test Coverage](metamodel/evidence/coverage.md), `coverage/tests.md`. The requirements passing tests prove, counted by kind, then the code the instrumented runs executed, which was `code.md` before.

  Read together, each requirement is built and tested, built but untested, or not built.
- **Build and test runs say what they did** ([app-runtime-scripts](features/server/app-runtime-scripts.md)): `mde:build` writes `tests/raw/build.json`, the parts it built; each suite writes `tests/raw/<suite>.json`, from which the package counts its tests.
- **Test Vocabulary:** `checks: "storage"` marks a phrase that checks an entity's storage against the migrated database, so the Schema item covers the database too.
- **[Evidence Package](metamodel/evidence/evidence-package.md):**
  - results say what they found: a failing check names its first problem, and a count names what is missing;
  - Diagrams counts the diagrams the Method requires of the Specs against those delivered.

2026-10-06 — 0.3.68 — Reconcile Prototype guidance and strategy handoff.

- Bootstrap permits relevant Evidence reads for verification, diagnosis, review, and release; source-first reading remains the default for specification work.
- Guided and Controlled assess existing Prototype outputs against their applicable Targets and the current Meta-model before skipping completed stages; supported gaps are filled and remaining questions and work recorded.
- Method summaries reflect the required runtime Prototype Target and the full-stack runnable baseline.
- Prototype uses Capability Design and generated Authorization instead of instructing new applications to author legacy entity sections.
- The agreed prototype page set is retained compactly in `specs/architecture/ui.md`, including when no frontend is generated; the Feature, compiled Target, and user guidance agree.

_Two changes were released under 0.3.68: this one, and the one above (2026-10-07). An application reconciled to 0.3.68 may have only one of them; `mde update` to a later version brings both._

2026-10-07 — 0.3.67 — A tidy Evidence area.

- **[Evidence](metamodel/evidence/README.md) has one layout:**
  - `README.md` and `package.json`, the package, as a page and as data;
  - `checks/<check>.md`, one report per conformance check, replacing a folder per check;
  - `tests/<suite>.md`, with its screenshots, logs and `raw/` runner output;
  - `coverage/tests.md` and `code.md`, with each instrumented run's tool output in `coverage/raw/<run>/`;
  - `architecture/review.md`.
- **Reports and raw output are kept apart.** People read the reports; raw output (logs, coverage files, runner JSON) lives under `logs/` and `raw/`. Each run replaces its own, so nothing from earlier runs or abandoned attempts piles up.
- **[Evidence Package](metamodel/evidence/evidence-package.md):**
  - `mde verify` writes it whole on every run, with `evidence/package.json` as data for the Workbench's Evidence dashboard;
  - items are grouped (Build and tests, Coverage, Conformance, Reviews), each with its status, result, report, and a plain sentence on what it proves;
  - statuses now include partial and skipped.
- [Test Report](metamodel/evidence/test-report.md), [Code Coverage](metamodel/evidence/coverage.md) and [captured-command-output](features/testing/captured-command-output.md) follow the layout; the evidence Target's Outputs table is updated.

2026-10-07 — 0.3.66 — End-to-end tests with screenshots.

- **New feature [end-to-end-tests](features/testing/end-to-end-tests.md)**, compiled into the testing, evidence and web-ui Targets:
  - end-to-end scenarios run in a browser against the real application (its frontend, backend and own database), never a prototype runtime or substitute; a page still on one fails visibly;
  - scenarios are Gherkin in the Test Vocabulary (tagged `@e2e`), with screen phrases implemented once for every page;
  - each use case with a screen has its main flow walked as its actor, with the outcome asserted after a reload;
  - a screenshot follows each step that changes the screen, plus one at the end and one at failure, under `evidence/tests/screenshots/e2e/`;
  - the run is instrumented for code coverage;
  - one command, `mde:e2e`, run from `mde:test`.
- **[Test Report](metamodel/evidence/test-report.md):** the end-to-end report `evidence/tests/e2e.md` shows each step with its screenshot, as a storyboard of the use case.

2026-10-07 — 0.3.65 — Test and code coverage, generated.

- **[Test Coverage](metamodel/evidence/coverage.md)** is generated by `mde verify`:
  - rows come from the Specs: use cases, guard rules, entity operations, and now each design term applied;
  - a scenario proves a requirement by its tag, or an operation by performing it;
  - a provisional transition has no operation, and so no row.
- **Test Vocabulary:** a phrase that performs an entity operation names it in `operation` (a fixed name, or `{operation}` from the step). With `refusal` set, the phrase proves the operation is refused to a role.
- **[Code Coverage](metamodel/evidence/coverage.md)** says where its data comes from:
  - each instrumented run leaves its tool's coverage summary and report in a folder under `evidence/coverage/`, with a `run.json` naming the run, the tool and each exclusion with its reason;
  - the threshold is `coverage.threshold` in `mde.json`, 80% by default;
  - with a generic engine, an operation's service code is the code implementing its design terms.

2026-10-06 — 0.3.64 — Design terms are described and verified.

- **[Design Catalog](metamodel/design/model/design-catalog.md):** each term has a `description`, in plain words for the designer and the reviewer: what it gives, not how. `means` stays the precise contract.
- **Every applied term is verified by scenario:** at least one scenario tagged `@term:<id>` exercises what its `means` says and passes. Structural terms (`unique`, `index`, naming) are verified against the migrated test database.
- **Features:** [engineering-for-reuse](features/server/engineering-for-reuse.md) now requires each applied term to be described, implemented once and verified. A term without passing verification is not done. [readable-test-data](features/testing/readable-test-data.md) adds the `@term:` tag. Recompiled into the server, persistence, application-design and testing Targets.

2026-10-06 — 0.3.63 — Engineering for reuse, and tests as readable data.

- **New feature [engineering-for-reuse](features/server/engineering-for-reuse.md)**, compiled into the server, persistence and application-design Targets:
  - each entity's model is declared once, and nothing restates its fields;
  - a generic path, written once, serves every entity;
  - per-entity code is only rules, decisions and justified overrides;
  - mature libraries carry the infrastructure;
  - a working pattern is never copied into another file;
  - each design term is implemented once.
- **[Design Catalog](metamodel/design/model/design-catalog.md):** each term records its `implementedBy`, the one component that implements it. This is the reuse map: the first design that applies a term causes its implementation, and every later one reuses it.
- **New Test Vocabulary** (`specs/design/test-vocabulary.json`): the application's step phrases, each with its keyword, pattern, meaning, table and one implementation. The AI writes it as it tests, and adds a phrase only when none can say what a scenario needs.
- **New feature [readable-test-data](features/testing/readable-test-data.md)**, compiled into the testing Target:
  - scenarios and data are Gherkin with tables;
  - records are named by display label, never by id;
  - steps are only vocabulary phrases, with no per-entity step definitions;
  - shared data is a shared background;
  - scenarios are tagged with the use case, each operation, and `@rule:<rule>` for each guard's rejection;
  - every guard is proven both ways.

2026-10-06 — 0.3.62 — Design is stated in the application's own terms: a design catalog, and a capability design per capability.

- **New [Design Catalog](metamodel/design/model/design-catalog.md)** (`specs/design/catalog.json`): the application's design vocabulary. Each term is defined once, by the AI as it designs, with:
  - what it applies to;
  - what it means, in one technical sentence;
  - how this application realizes it;
  - its options;
  - the storage columns it adds;
  - the Method aspect it adopts.

  Its defaults hold for the application, every entity and every operation unless a design says otherwise. The Method's aspects are the starting vocabulary.
- **New [Capability Design](metamodel/design/model/capability-design.md)** (`specs/design/capabilities/<capability>/design.json`): the catalog terms each entity and each operation applies, with their options, and storage names only where they differ. It contains no prose. It replaces Entity Design, the per-entity design files.
- **[Data Model](metamodel/design/model/data-model.md):** an entity's Storage View follows from the catalog's naming convention, the columns its terms add, and the capability design's overrides. Nothing that follows from the convention is written.
- **New feature [design-in-catalog-terms](features/application-design/design-in-catalog-terms.md)**, compiled into the application-design and persistence-design Targets:
  - design only in catalog terms;
  - nothing written that is absent;
  - every fact once, at its source;
  - one term per meaning.

  What doesn't fit becomes a term, or a decision with its rationale.
- **Follow-on updates:** Entity, Design, optimistic locking, storage, API and application-design wording.

2026-10-06 — 0.3.61 — Pages are generated, not designed: no page specifications, UI catalog, or navigation diagram.

- **Removed concepts:** Page, UI Catalog and Navigation Diagram. A page is generated from the requirements, and the generated page is the design, reviewed running, not as a document describing it. The requirements already say what a page needs:
  - the entities and their operations;
  - the use cases and their actors;
  - the roles and their success factors (a role's dashboard is its factors);
  - the authorization derived from the use cases.
- **New: [UI conventions](architecture/ui.md#ui-conventions-the-pages-are-generated-not-designed)** in the UI architecture. They are:
  - each ABE gets a list and a detail page;
  - each use case gets a flow (a wizard when it has steps);
  - each role gets a landing page (its dashboard and use-case launcher);
  - actions follow authorization and the lifecycle;
  - routes follow the entities.

  An application states only where its conventions differ, once. A choice for one page that the conventions do not make is a design decision.
- **Feedback lands where it lasts:**
  - a correction about meaning goes to the requirements;
  - a correction that holds for every page goes to the conventions;
  - a correction for one page goes to that page's code, which is then maintained, not regenerated, with a test that keeps it.
- **The page vocabulary moves:** the patterns, canvases, panels, actions and services move from the Page concept into the UI architecture, as the language the conventions and UI rules are written in.
- **The UI rules follow:**
  - the ui-design Target produces the pages, any conventions that differ, and decisions, no longer page specs or a catalog;
  - the prototype's step 3 proposes the page set in the conversation, with no diagram;
  - the build-frontend stage generates by the conventions.
- **The UI check proves use cases:** each use case is proven by a test scenario tagged with it (`@<use-case>`) or with each operation it invokes (`@<entity>.<operation>`); see the Evidence Package's UI row.

2026-10-06 — 0.3.60 — An oversight role reads every entity.

- [Role](metamodel/requirements/model/role.md) and [Authorization](metamodel/design/model/authorization.md): a role with oversight of the whole application, which no use case describes (a system administrator), declares `reads: all` in its frontmatter and may read every entity. A role's Permissions / Constraints explain in words; they do not grant.

2026-10-06 — 0.3.59 — Requirements hold business meaning only: use cases are more than one operation, workflows live in their capability, and an entity's design and authorization move out.

- [Use Case](metamodel/requirements/behavior/use-case.md): a use case is not a single operation. It is what a person sets out to do, invoking several operations; an action that is one operation is the entity's, and viewing a record is a page. Its Design Semantics section is gone. `mde verify` reports a use case that invokes fewer than two operations.
- [Workflow](metamodel/requirements/behavior/workflow.md): it belongs to its capability (`capabilities/<capability>/workflows/`). Its Steps are a table (`Step | Role | Does | Reaches`), which the Workbench draws as swimlanes and a later realization can turn into BPMN. It describes; it does not execute.
- [Capability](metamodel/requirements/model/capability.md): the overview points rather than contains. It adds Workflows and Conceptual Data Model links, and `workflows/` is a reserved folder.
- [Entity](metamodel/requirements/model/entity.md): no `## Authorization`, `## Design Semantics`, or `## Storage View`. Each operation says what it requires and what it does. Specs from before still work.
- New Entity Design (`metamodel/design/model/entity-design.md`, since replaced by Capability Design): an entity's Design Semantics and Storage View, at the entity's own path under `specs/design/`. The [Data Model](metamodel/design/model/data-model.md) is its Storage View.
- New [Authorization](metamodel/design/model/authorization.md): `specs/design/authorization.json`, generated by `mde authorization` from the use cases' actors and the operations they invoke. Nobody writes it by hand.
- [Bootstrap](bootstrap.md): never read derived files (SVGs, rendered diagrams, `authorization.json`, evidence), and read the Specs top down, a level at a time. On serviceProvider, the entities' requirement text is 55% smaller.
- Features and Targets follow: business requirements, persistence design, API design, application design, and prototype.

2026-10-06 — 0.3.58 — A workflow can carry a linked illustration.

- [Workflow](metamodel/requirements/behavior/workflow.md): a workflow may embed an SVG of itself. It shows the roles as lanes, the steps in order with their states, and what is outside the application. Every item links to the spec it shows: lanes to roles, steps to use cases, states to the lifecycle, checks to rules, and out-of-scope items to the Domain's scope. The Workbench opens each item's spec from it.

2026-10-06 — 0.3.57 — A Storage View column can say it is an aspect's.

- [Data Model](metamodel/design/model/data-model.md): a column that stores no attribute may also be `aspect: <name>`, for a column an aspect needs, such as `aspect: ordering` for a position or `aspect: softDelete` for a deletion marker. Before, the markers were only `key`, `foreign key`, `audit`, and `version`, so such columns had nothing correct to say.

2026-10-05 — 0.3.56 — The Entity concept's example Relationships table is shown as an example.

- The example table in [Entity](metamodel/requirements/model/entity.md) is now a code block. Its links (`../customer/customer.md`) are illustrations, and as live links they pointed at files that do not exist, which the Method's link check reported.

2026-10-05 — 0.3.55 — Annotations and bookmarks for the application's own users, each defined by an interface a package implements.

- **Annotations for end users** ([Feature](optional-features/collaboration/annotations.md), in the web-ui, api, and persistence Targets; the new `annotations` application aspect turns it on).
  - Users note a part of a page or a record. A note is private or shared with everyone who may see its target, open or resolved, and found again by `id`, `data-testid`, then path. A note whose element is gone is shown as detached.
  - It replaces the development-only reviewer annotations, which assumed a library MDE no longer ships and a Workbench embedding handshake.
- **Bookmarks** ([Feature](optional-features/collaboration/bookmarks.md)) realize the `bookmark` aspect: a ☆/★ toggle on the record's page and a **Bookmarks** list in the shell, both per user. A record that is gone or out of reach stays listed as unavailable, without revealing its label.
- **An interface, so one package fits any application.** Both are meant to ship as a front-and-back package, and each Feature defines what joins them:
  - the HTTP contract (`/api/annotations`, `/api/bookmarks`, with the shapes and refusals);
  - the ports the application supplies to the back half: its current user, its `canView` authorization, a `label` for records, and its store with the package's migration;
  - the front half's mount (`mountAnnotations`, `mountBookmarks`, `bookmarkToggle`).

  An application uses MDE's package where one exists for its stack, and otherwise implements the same interface.
- web-ui checks: annotations are no longer a development-flag tool.

2026-10-05 — 0.3.54 — Starting the application again restarts it.

- **`mde:start` restarts** ([start contract](features/server/app-start-contract.md), [script roles](features/server/app-runtime-scripts.md)). It first stops the application's own run, if one is still going, then starts afresh, so starting is always safe to repeat.
  - It knows its own run by what it recorded when it started: each tier's process id, kept in the App area (for example `app/logs/run.json`), and checked to still be that process before stopping it.
  - It stops each tier's whole process tree, and the database only when this application started it.
  - A port held by anything else is reported (the port and the process holding it) and left alone; `mde:start` never kills a process it did not start.
  - The Prototype's pages follow the same rule.
- Why: a start left behind (an old development server) held the port, and the next start failed, or, before ports were strict, moved to another port.

2026-10-05 — 0.3.53 — ABEs: entities grouped around a primary concept under their capability; relationships as a table; a conceptual data model, and one logical model per ABE.

- **ABE** (Aggregate Business Entity), a new [concept](metamodel/requirements/model/abe.md):
  - A cohesive set of entities around one primary business concept, in a folder under its home capability (`capabilities/<capability>/<abe>/`), named after its Primary Entity.
  - The **Primary Entity** is the entity spec named after the folder, an ordinary `type: entity`. Its spec also carries the ABE's purpose, the rules that span its entities, and its `## Levels` (which supporting entities are `Standard` or `Enterprise`; the rest are `Simple`, matching the industry pattern variants).
  - A new [Feature](features/business-requirements/abe.md), in the business-requirements and Prototype Targets, tells the agent to find a capability's ABEs first, give each one home, and specify only the entities at the Goal's level.
  - Industry patterns map to ABEs, and their variants to the levels.
- **Entities move into their ABE folders** ([Entity](metamodel/requirements/model/entity.md)). Applications created before ABEs keep `specs/requirements/entities/`; the runtime reads both. Entity names are unique across the application.
- **Capabilities** ([Capability](metamodel/requirements/model/capability.md)): a capability folder holds `overview.md`, `use-cases/`, `business-rules/`, `events/`, and its ABE folders (every other folder). The overview lists `## ABEs` instead of `## Entities`. Business events about an ABE's entities live in its `events/`.
- **Relationships as a table**: `Related | Role | Cardinality | Kind | Cascade | Description`.
  - Cardinality is `1`, `0..1`, `0..*`, or `1..*`.
  - Kind is `association`, `composition`, or `reference`; it also states the related records' lifecycle.
  - Cascade is what an `update` or `delete` does: `cascade`, `restrict`, `detach`, or `none`.
  - The bullet form is still read in older specs.
- **Data model diagrams in two levels:**
  - The new [Conceptual Data Model Diagram](metamodel/requirements/diagrams/conceptual-data-model-diagram.md) (`erd.md`) shows the ABEs by capability, with links labeled by role and no cardinality.
  - The [Logical Data Model Diagram](metamodel/requirements/diagrams/logical-data-model-diagram.md) is now one per ABE (`erd-<abe>.md`). It shows the ABE's entities and attributes at the application's level and its Primary Entity, with neighbouring ABEs' entities as bare boxes. Composition is drawn as a solid line, reference as dashed.
  - The diagrams Feature's update rules and checks follow. The physical model stays split by capability.
- The Prototype's step 1 draws the conceptual model, then each ABE's logical model, at the Simple level; step 2's primary entities are the ABEs' Primary Entities.
- Icons: the logical data model diagram's icon is now 🔗, no longer the 🧩 it shared with Capability.

2026-10-04 — 0.3.52 — Use-case wizards: every role starts from what it wants to do.

- **Use-case wizards.** A new [Feature](features/ui-design/use-case-wizards.md), in the ui-design, web-ui, and Prototype Targets. It applies to every application with a UI, not only prototypes.
  - Each role has a **use-case launcher**: the use cases whose actors include it, grouped by capability. It updates when the role changes, and is in the navigation diagram.
  - Each use case a user performs is a **wizard**, with steps derived from its Spec: choose a subject that meets the preconditions, enter the inputs, review, act through the declared operations, show the outcome.
  - Each step **reuses** an existing list, detail, or form component, never a copy. The use cases come **from the Specs** (the runtime's `GET /use-cases`, or generated at build time), never from a hand-written list.
  - Nothing is written before the Act step, a failed operation shows the server's message there, and Back keeps what was entered.
  - It came from serviceProvider. Asked for this, its AI produced a hand-copied catalog of tiles linking to list pages, with hints, filtered by role only on load.

2026-10-04 — 0.3.51 — A prototype's pages always name their application, and show their errors.

- **Prototype step 4** ([Prototype](features/prototype/prototype.md)):
  - When the pages' server is started other than by the Workbench's App view, their build configuration defaults the application to the project folder it sits in, and the runtime address to `MDE_WORKBENCH_PORT`.
  - A failed call is shown with the runtime's message, never as an empty list.
  - Why: serviceProvider's pages, on a server started before the App view set these, sent no application. The Workbench answered "Unknown entity", and the pages showed no data and no error.

2026-10-04 — 0.3.50 — A busy port is an error, never a silent move.

- **Busy ports.** In the [configuration contract](features/server/env-contract.md), a server whose port is busy now fails with that error and never moves to another port (a Vite app sets `strictPort`), so the address the Workbench opens is the one the server runs on. serviceProvider's pages had moved from 5173, held by an old hrDemo dev server, to 5179, and Launch opened hrDemo.

2026-10-04 — 0.3.49 — Every port is set in the project's .env.

- **Ports in one place.** The [configuration contract](features/server/env-contract.md) now puts every port in the `.env` at the project root, next to `mde.json`, with `.env.example` committed listing each one with its default. That covers the pages' server (`WEB_PORT`), the API (`API_PORT`), the database (`DB_PORT` or its connection URL), and the Workbench (`MDE_WORKBENCH_PORT`). Source, scripts, and tool configuration read them and never hard-code a port: a Vite config, a proxy target, a container file, and `package.json`'s `"mde": { "url": "http://localhost:${WEB_PORT}" }` all count. An address between tiers is built from them. A tier in its own folder loads the root `.env` (Vite: `envDir`). A new Check covers it. Ports had been scattered: in a backend `.env`, a Vite config, a proxy fallback, and `package.json`.
- The Prototype's step 4 starts the pages' server on `WEB_PORT` and declares its address with `${WEB_PORT}`.

2026-10-04 — 0.3.48 — A prototype's pages have a home in the Workbench and reach the right runtime.

- **Prototype step 4** ([Prototype](features/prototype/prototype.md)) now says how the generated pages reach the runtime and how the user opens them:
  - The runtime's paths are from the Workbench's root, with no prefix. The serviceProvider prototype called `/api/data/…` and got 404s.
  - Every request names its application with `folder=`, since one Workbench serves several.
  - Both the address and the application come from configuration: `MDE_RUNTIME_URL` and `MDE_PROJECT`, or their `VITE_` copies.
  - The App area's `package.json` has an `mde:start` that starts the pages' development server and declares its address (`"mde": { "url": … }`), so the Workbench's App view starts it (Start) and opens it (Launch). The pages had no such script, so the App view could neither start nor open them.
  - A new Check covers this.

2026-10-04 — 0.3.47 — Data models are drawn in Mermaid with their attributes; each diagram is a page of its own; large diagrams split by capability.

- **Data models in Mermaid.** The [logical](metamodel/requirements/diagrams/logical-data-model-diagram.md) and [physical](metamodel/design/diagrams/physical-data-model-diagram.md) data models are now a Mermaid `erDiagram` in their page (`erd.md`, `pdm.md`), not Graphviz DOT rendered to SVG. The logical model shows each entity's business attributes with a logical type, identifier first, and crow's-foot cardinality with a verb label on each relationship. A many-to-many relationship is one line unless the business gives the association meaning of its own. The physical model shows columns with `PK`, `FK`, `UK`. The DOT drawings (bare boxes, junction diamonds, numbers at the line ends) were hard to read on a model of any size. Use-case behavior stays in DOT.
- **One diagram per page.** Each diagram is a page of its own, typed with its kind, never a page collecting several ([Diagram](metamodel/shared/diagram.md)).
- **Large diagrams split by capability.** A logical data model of more than about a dozen entities, or a use-case diagram of more than about fifteen use cases, becomes one page per capability (`erd-<capability>.md`, `use-cases-<capability>.md`, likewise `pdm-<capability>.md`), each of the same kind. The overview page (`erd.md` with entities and relationships only, `use-cases.md` with actors and capabilities) links them.
- The Prototype's first step draws both diagrams in Mermaid; the render step added in 0.3.45 is no longer needed there.

2026-10-04 — 0.3.46 — Hierarchy and Tags aspects; Sorted Items; roles state their Critical Success Factors, and each gets a dashboard.

- **New aspects.** `hierarchy` (entity): instances form a tree through a parent of the same entity, with no cycles; options for the parent relationship, maximum depth, leaf-only use, and what deleting a parent does. `tags` (entity): users attach any number of tags and find instances by them; free or controlled vocabulary, shared or personal. A classification the business reasons about stays an attribute or an entity.
- **Sorted Items.** The `ordering` aspect (relation) is labelled Sorted Items and defined for line items: each child has its position, items are inserted, moved, and removed, and positions close up. New options: the position `field`, whether users may `reorder`, and `numbering` sequential or gapped. Its name is unchanged, so existing declarations stand.
- **Critical Success Factors.** A new [Feature](features/business-requirements/role-success-factors.md), in the business-requirements and ui-design Targets. Each role that owns outcomes states three to five Critical Success Factors in its new `## Critical Success Factors` section ([Role](metamodel/requirements/model/role.md)). Each factor has a measure defined from the model, a target, an at-risk threshold, and the action the role takes through a use case. In Design, each such role gets a dashboard page, its starting page by default. The dashboard has one panel per factor, showing value against target and status, and each panel leads to the records behind the measure and to the action.

2026-10-04 — 0.3.45 — The Prototype's first step renders its data model.

- **Step 1 renders the logical data model.** The [Prototype](features/prototype/prototype.md)'s first step now says how each diagram is drawn: the use cases in Mermaid; the logical data model in Graphviz DOT (`erd.dot`), rendered to `erd.svg` with `mde render-diagrams` and embedded in `erd.md`, never redrawn in Mermaid. The step is shown only when `mde render-diagrams --check` passes. The Method acceptance test found an agent that wrote the DOT source, then drew the model again in Mermaid and never rendered it.

2026-10-04 — 0.3.44 — Requirements start from industry patterns; Status has a fixed shape.

- **Industry patterns.** A new [Feature](features/business-requirements/industry-patterns.md), in the business-requirements and Prototype Targets: when eliciting a domain, consult the [MDE Industry Patterns](https://github.com/AI-MDE/Industry-Patterns) catalog, take the closest pattern's concepts, relationships, lifecycles, baseline rules, and roles that the business needs (in the variant the Goal needs, Simple for a prototype), named in the business's own words; turn its modeling questions into Questions with defaults; check the model against its anti-patterns; and record what informed the model in the [Domain](metamodel/requirements/model/domain.md)'s new `## Industry patterns` section (or that none matched, or that the catalog could not be reached).
- **Status's shape.** [Status](metamodel/work/progress/status.md) has one section each, in order: `## Stage`, `## Approved`, `## Progress`, `## Next` (and `mde init` writes it so). The Prototype's four steps are its stages. The Method acceptance test found that an agent following the old template (Progress and Next only) never wrote the stage and its state.

2026-10-04 — 0.3.43 — Diagrams live with their section; one command, `/proceed`, moves the work forward.

- **Diagrams live with the section whose knowledge they show**, in its `diagrams/` folder, read and reviewed with the Specs they depict: `specs/requirements/diagrams/` holds the use cases and their behavior, the logical data model, and the significant business lifecycles; `specs/architecture/diagrams/` the architecture and the interaction between its layers; `specs/design/diagrams/` the physical data model, navigation, and every other state diagram. They were under `docs/diagrams/`, an area the manifest does not declare. The [Interaction Diagram](metamodel/architecture/diagrams/interaction-diagram.md) moves from Design to Architecture: it shows how the layers and components communicate (who calls whom, by what means, in what order) on the main request path and in each key scenario that crosses another boundary, and is created with the architecture diagram. The architecture `diagrams` Feature takes its rules and gains Checks it lacked; the application-design `diagrams` Feature, which held only that rule, is gone.
- **One command moves the work forward.** [`/proceed`](commands/proceed.md) replaces `/start`, `/next`, `/build`, and `/go`: from the state of the work, it starts (records the Goal and the Strategy), applies answered questions, continues the stage under way, or, when a stage is done, records the user's approval and starts the next; after the last, it says whether the Goal looks achieved. The commands are now `/proceed`, `/verify`, `/review`, and `/release`.

2026-10-04 — 0.3.42 — What an agent reads, and commands that follow the flow.

- **What to read.** The [bootstrap](bootstrap.md) has a reading map: what to read in every session, in a stage, for a kind of output (the matching Target and the Spec's concept), when verifying or choosing a stack, and for a command; and what an agent does not read unless asked: `features/` (the source the Targets are compiled from; the Target holds everything they require), `CHANGELOG.md`, and the Meta-model's tooling conventions (`metamodel/README.md`, `okf.md`, `metamodel-view.html`, `scripts/`). The Method is about 99,000 words; a stage needs a few thousand.
- **Commands follow the flow.** `/next` is new: the user moves to the next stage, which is their approval of the stage before; it is recorded in [Status](metamodel/work/progress/status.md) under the new **Approved** entry, with the stage's state at the time (a stage left failed or blocked is recorded so, not as a pass; under Controlled, an unmet check needs the user's waiver). `/start` records the Goal, the chosen Strategy, the stages the work takes, and the first one. `/build` works as a stage runs. `/verify` runs `mde verify`, assesses the Targets' Checks, fixes a failure once, and reports. `/review` acts on the user's Reviews and Annotations (the agent never writes them). `/release` follows the release instructions. `/go` continues the current stage; moving on is `/next`. The "workflow profile" `/verify` mentioned, which existed nowhere, is gone.

2026-10-04 — 0.3.41 — Every link in the Method stays inside the Method.

An application gets its own copy of `method/` and nothing beside it, so a link out of `method/` (to the MDE repository's docs, its tools, or a work file of its own) was dead in every application, and two links pointed at files that no longer exist. Fixed: the Cucumber profile link in architecture/testing now names the Gherkin traceability Feature; requirements visualization in the Requirements stage points at the Prototype Strategy; the Markdown DSL library, the features cleanup record, and two changelog entries are named, not linked. The Method's contract test now fails on any link that leaves `method/` or leads nowhere.

2026-10-03 — 0.3.40 — Development sign-in accounts are listed beside the seed.

The [runnable migrate/seed](features/persistence/runnable-migrate-seed.md) Feature: when the application has sign-in, the seed's development accounts are listed in the App area's `data/accounts.md` (one table, `Email | Password | Role`, fictional, development only), kept in step with the seed. The Workbench's App view shows them. The persistence Target and its verification are recompiled with the new rule and check.

2026-10-03 — 0.3.39 — A use case's Invoked Entity Operations have a readable form.

The [Use Case](metamodel/requirements/behavior/use-case.md) concept gives the Invoked Entity Operations format: one entity per line: a link to the entity, a dash, and its operations (`— Approve, Reject`), each operation named as the entity declares it. The Workbench reads it to walk the use case against live data.

2026-10-03 — 0.3.38 — One flow for every Strategy: stages in order, verified once-fixed, moved on by the user.

- Every Strategy works through a default sequence of stages: Requirements, Architecture, Design, App skeleton and tooling, Backend, Frontend, Testing, Docs. The AI takes those the Goal needs and says which it skips. Two new stage pages: App skeleton and tooling (dev setup and run app, moved from Backend) and [Docs](strategy/stages/docs.md) (documentation, moved from Release). Release follows the sequence when the user asks for one.
- [How a stage runs](strategy/guided.md#how-a-stage-runs) replaces the step loop: read Work, Specs, and App; plan; produce, guided by Targets and shaped by the Meta-model; record and trace; verify; report status (passed, failed, or blocked on a question) with the recommended next step.
- A failed verification gets one fix and one more verification; if it still fails, the work stops and the user decides.
- Moving to the next stage is the user's decision, and is the approval of the stage before.
- The Strategies differ in when verification happens: delayed for Prototype and Guided, immediate (at the end of every stage) for Controlled. Controlled no longer requires a review before acceptance.
- Review is the user's feedback and corrections to the Specs, at any time; it never holds up the work unless the user sets a review to wait on.
- The [Prototype](strategy/prototype.md#stages-in-a-prototype) Strategy maps each stage to what it becomes on the runtime (Backend is the runtime plus seed data; no skeleton) and on a full stack.
- [Status](metamodel/work/progress/status.md) records the stage and its state; [Goal](metamodel/work/progress/goal.md): the AI says when it looks achieved, the user decides and sets the next.
- The docs (goals and strategies, workflow, operating concepts, prototyping) describe the same flow; the outdated prototype "phases" are gone.

2026-10-03 — 0.3.37 — A reference type may be written `Client ref`.

The [Entity](metamodel/requirements/model/entity.md) concept lists `Client ref` beside a bare entity name as a reference type, as specs commonly write it; the runtime reads both.

2026-10-03 — 0.3.36 — A prototype's pages call the runtime through the Workbench.

The [prototype](features/prototype/prototype.md) Feature's generated pages call the MDE runtime's API as the Workbench serves it for the application (`mde workbench <app>`), rather than a separate `mde runtime` process, which is removed (tools 0.3.35). A frontend on a local development server calls it directly.

2026-10-03 — 0.3.35 — A prototype is usable as soon as its sample data exists.

Now that the runtime runs entity specs as written, the [Prototype](targets/app/prototype.md) Target says the prototype is usable after step 2: once the sample data exists, the user tries the application live in the Workbench with no code (lists, profiles and related records, create and edit forms, state changes, use cases), and `mde runtime` serves the same as an API. Step 4, generated pages, is optional, for when the user wants the application's own look and page flow. The [prototype](features/prototype/prototype.md) Feature states the seed's form (each entity's records under its name, `id`s for referenced records, parents before children, the spec's state values), that it loads on the first run into `app/data/data.json` (delete it to reload), and that role-based behavior needs each entity's Authorization written as the table.

2026-10-03 — 0.3.34 — The runtime runs an entity from its spec as written.

The MDE runtime read only JSON entity definitions, so an application specified the Method's way (Markdown entity specs) gave it an empty model, and a prototype's data and pages had nothing to run on. It now reads the [Entity](metamodel/requirements/model/entity.md) spec itself: attributes (types, enum values, references, the key), single-valued relationships as references (the other side is derived), operations (Read gives listing and viewing; a prohibited one is left out), states, transitions written `Active → Inactive: Deactivate`, and authorization written as an operation-by-role table of Yes, No, or Conditional, which it enforces. The Entity concept documents these forms; prose authorization stays readable but is not enforced, and rules are not executed. An entity defined both in Markdown and in JSON is refused, so the two cannot drift.

2026-10-03 — 0.3.33 — A prototype's pages are generated against the runtime's API.

Step 4 of the [Prototype](targets/app/prototype.md) Target no longer needs page specs or a UI catalog: the AI generates the frontend from what the user agreed in steps 1 to 3 (the requirements, the data profiles, the page set and navigation), in the chosen stack's frontend technology and UI profile (a React app with Carbon for `nest-carbon`) where the stack's frontend lives, or as plain static pages in `app/prototype/` with no stack. The pages call the MDE runtime's API, served on its own port by `mde runtime <app>`, separate from the Workbench (`GET /model`, `GET /data/<entity>[/<id>]`, `POST`/`PATCH`/`DELETE /api/<entity>[/<id>]`, `POST /api/<entity>/<operation>`, `POST /use-cases/<name>/run`), sending the acting role in `x-role` and `x-actor`; a frontend on a local development server calls it directly, with the runtime's address in its configuration. There is still no backend code and no SQL. A correction about meaning goes into the Specs; one about the pages, into the generated frontend. When the next Goal is to build, the generated frontend can be carried over, its calls moved to the real API, and the page specs are written from the pages the user agreed.

2026-10-03 — 0.3.32 — A prototype is a mode of the Prototyping Strategy, not a stack.

The `prototype` stack added in 0.3.31 is removed. A prototype is always shown by the MDE runtime against JSON data, whatever stack the application has: steps 1 to 3 of the [Prototype](targets/app/prototype.md) Target (use cases and data model, the data with navigation, the site navigation) do not depend on the stack, and only step 4, the pages, takes the chosen stack's UI profile (its `ui:` setting), or a neutral style when no stack is chosen yet. Choosing a stack is optional during a prototype and is not a commitment to build on it.

Step 4 now describes what the runtime supports today: each page spec's structure shown in the Workbench, with its interactions tried live against the data (each entity's list, profile, and forms with related records, and each use case run step by step). Rendering a page spec itself as a working page in the stack's UI profile is not yet supported, and is recorded as a limitation when the pages are shown.

2026-10-03 — 0.3.31 — A prototype is shown in four visuals, on the MDE runtime against JSON data.

A prototype is the application shown to the user, and corrected, before it is built. It now has its own Target, Feature, and stack:

- **The [Prototype](targets/app/prototype.md) Target**, compiled from the new [prototype](features/prototype/prototype.md) Feature, makes it in four steps, each shown to the user and corrected before the next: (1) the use-case and logical data model diagrams; (2) the data with navigation: the primary entities, each with a data profile and connected fictional sample data in the runtime's JSON data, browsed from a list to a record to its related records; (3) the site navigation: the page set and the navigation diagram; (4) the web pages, from page specs and the UI catalog, rendered live by the runtime against the same data. Everything shown comes from the Specs and the JSON data; no frontend or backend code, SQL, or migrations are written for a prototype.
- **The prototype stack** (`stacks/prototype.yaml`, since removed): the MDE runtime, in the Workbench, against JSON data (`app/data/seed.json`), with the business-requirements, UI design, and Prototype Targets.
- **The [Prototyping Strategy](strategy/prototype.md)** always applies the Prototype Target and uses the prototype stack by default; the planned "prototype stack with simulated backend" phase is now how a prototype is made. When the user chooses a full stack instead, the prototype is the application itself, with the checkpoint, the runnable baseline, and running it before reporting it ready, as before. The prototype's Specs carry over as the starting point when the next Goal is to build.

2026-10-02 — 0.3.30 — Page specs and the UI catalog are written so they can be checked.

Page specs and the UI catalog restated what other layers define, and nothing tied them together: UI had the weakest verification. Their references now follow formats a tool can check (`mde verify`'s UI row):

- A Page (`metamodel/design/page.md`, since removed)'s Users link the role specs; an action that changes or fetches data names the entity operation it invokes as `` `entity.op` `` (`` `employee.create` ``), an action that only navigates links the page it opens; Navigation links page specs.
- The UI catalog (`metamodel/design/ui-catalog.md`, since removed)'s Page column is the page id (the spec's file name), a route belongs to one page, and operations deliberately without a page are listed under `## Operations without a page` with the reason.
- A scenario that performs an entity operation is tagged with it (`@employee.create`, the `gherkin-traceability` Feature), so each operation a page offers is tied to its test.
- The `ui-catalog` and UI design `operation-coverage` Features check these; the Evidence Package has a UI row.

2026-10-02 — 0.3.29 — A prototype is agreed before it is built, and it starts on its own.

A new application under the Prototyping Strategy was generated with no stop for the user, without design, and handed over with instructions to create its database by hand; `mde:start` then failed.

- **The checkpoint.** Before any application code, the [Prototyping Strategy](strategy/prototype.md#before-building-the-checkpoint) shows the user, together, the conceptual requirements (entities and relationships, roles, use cases), a minimal architecture (`specs/architecture/overview.md`: languages and frameworks per tier, the database, how the application runs), and a minimal design (the page set, one line per page, and the data model as the entities' Storage Views), and waits for an explicit go. It is the Strategy's one gate.
- **The runnable baseline.** Even with no Targets selected, a prototype follows the runtime scripts, start and health, configuration, and runnable migrations and seeds Features from the start. The [runnable migrations and seeds](features/persistence/runnable-migrate-seed.md) Feature now requires the project to create its database when it is missing (`mde:start`, or a `db:create` step it runs first), reporting the exact connection when it cannot, and rules out schema auto-synchronization as a substitute for migrations; [start and health](features/server/app-start-contract.md) brings up the application's own database before its components. The persistence and server Targets carry both, recompiled, so Guided and Controlled work gets them too.
- **Run it before saying it is done.** The prototype is reported ready only after the agent has run `mde:install`, `mde:start`, and `mde:health` from a clean state and gone through each page; a failure is reported with its actual error and fixed, never handed to the user as setup steps.

2026-10-02 — 0.3.28 — An entity's storage lives in the entity file only.

An application kept its physical data model in a separate file, `specs/design/data/physical.md`, beside the entities' own Storage Views, and the entity specs, that file, and the migrations drifted apart (`hire_date` against `start_date`, a missing `employment_type`, `project_role` against `role_on_project`). The Method had invited the second copy: the Data Model named both `specs/design/data-model.md` with its tables and a Storage View on each entity. The earlier rule is back: one entity, one file.

- The [Data Model](metamodel/design/model/data-model.md) is the set of entities' `## Storage View` sections; there is no separate data model file. Conventions that span entities (column naming, shared types, migration rules) belong in the architecture's persistence topic.
- A Storage View's column table is `Column | Attribute | Type | Constraints`: every attribute has exactly one column, and a column that stores no attribute says what it is (key, foreign key, audit, version), so a rename is one edit of the attribute and its row.
- A Storage View starts with ``Table: `<name>` ``, so a tool can find its table.
- The `storage-view-model` Feature (persistence design) says to fill the entity's Storage View and never create a separate physical model file or restate the attributes, with a check for both. The persistence-design Target no longer lists a data model file among its outputs, and the physical data model diagram is drawn from the Storage Views. The Specs folder catalog no longer has a `specs/design/data` folder.

2026-10-02 — 0.3.27 — The Features compile into the agreed Targets, with the Method's own compiler.

0.3.26 stripped the Targets instead of cleaning up the Features. This undoes that: every rule and check of the Targets agreed before the strip (0.3.25) is back, and now comes from a Feature, compiled by the Method's earlier compiler, [`scripts/compile-targets.mjs`](scripts/compile-targets.mjs), with its logic unchanged. No Target is edited by hand.

- **How a Target is compiled.** Only its skeleton is authored: frontmatter (`id`, `title`, `applies_when`), Purpose (what it is for and what it governs), and Outputs. Its *Composed behavior* is each contributing Feature's *Impact on* section, tagged `[feature: <id>]`; its checks compile into `targets/verification/<target>.md` and the Features' *Audit* into `targets/audit/<target>.md`; `targets/catalogue.json` indexes them. Two changes to the compiler: links in copied Feature text are re-based, so they resolve from the Target's folder; and it no longer writes `targets/aspects-catalogue.json`, since aspects are independent of Features and their catalog is `metamodel/aspects.json` (`metamodel/aspects.json`, since retired).
- **Features trimmed to the agreed Targets.** A Feature's `impacts` names only the Targets that include it; 89 *Impact on* sections the agreed Targets never included moved to the Feature's *Detail* section, which compiles nowhere (11 Features, mainly architecture ones whose guidance lives in `architecture/`, now feed no Target). Each remaining *Impact on* section and Checks section holds the agreed text. *Impact on api* and *Impact on persistence* come before *Impact on api-design* and *Impact on persistence-design*, because the compiler takes the first heading that begins with the id.
- **New Features for what the Targets held themselves**: the business-requirements concept rules (domain, capability, entity, use case, business rule, role, business event, workflow, glossary, aspects, diagrams); application design (what design does, policy in requirements, use-case and aspect realization, the capability index, verifying requirements and design, diagrams); UI design (the page set, actions and their target, maintenance, operation coverage, the built page, diagrams); architecture (resolving selections into Specs, content, conformance, diagrams); API design and persistence design rules; dev setup's readiness logs; testing's running the tests; and checks spanning several Features of one Target. Evidence attaches to existing Features (the Evidence Package to `evidence-attachment`, test reports to `use-case-execution-report`, code coverage to `code-coverage-matrix`), with new `features/evidence/` Features for test coverage and the architecture review.
- **No duplicated guidance.** Seven Features that fed no Target and repeated what now lives elsewhere are removed: `authentication`, `business-event-recording`, `layering-boundaries`, `repository-pattern`, `transaction-boundaries`, and `capability-slices` (their guidance is in `architecture/`), and `carbon-ui-profile` (it is the stack profile `stacks/carbon-ui.md`). `ui-patterns` no longer repeats the preferred page patterns, which the Page (`metamodel/design/page.md`, since removed) concept defines.
- Links to the agreed Targets' section anchors now point to the Feature that holds the rule. The Targets and Features READMEs and the Targets index describe the compiled shape.

2026-10-02 — 0.3.26 — Targets list their Features instead of copying them.

With Features back as the source, the Feature guidance that 0.3.19 had copied into the Targets comes out of them, so each piece of guidance lives in one place.

- **Every Target has a Features section**: each Feature whose `impacts` names it, with a one-line purpose. The agent reads the Target, then the *Impact on* section and Checks of each listed Feature that applies to the work. The Targets README describes the shape: Applies when, Governs, Outputs, Features, Rules (only what no Feature supplies), and Checks.
- **Feature-built Targets** (API, deployment, integration, persistence, run app, server, testing, web UI, Method change) keep their scope and outputs, and their Checks ask that the outputs exist and pass the listed Features' Checks. Their rules were all Feature content.
- **Targets with their own judgment** keep it and drop what a Feature supplies. Business requirements: business-transaction analysis and governed values. Application design: decisions and traceability, and sample data. UI design: the page set, pattern selection, operation coverage, and the UI catalog. Persistence design: storage-view derivation, audit history, and optimistic locking. Development setup: the install-dev script. Documentation: the guide and release-note rules. Architecture, API design, and evidence are unchanged.
- **Features catch up** where the Target held the newer decision. The user guide explains how to perform every implemented use case, step by step with a screenshot per step (`app/docs/`). Documentation is updated in the same step as the change. Release notes come from the Git range and become the release tag's message. Sample data is a concrete design output. Evidence and guide paths in the restored Features now follow the current layout: `evidence/tests/logs/`, the Evidence Package, `evidence/coverage/`, and `app/docs/`.
- Links into removed Target sections now point to the Feature: operation coverage, runtime scripts, and data sources.

2026-10-02 — 0.3.25 — Features are back, as the source of the Targets.

The Feature catalog (`features/`), removed in 0.3.3 through 0.3.19 as its Features were folded into the Targets, the Strategy, the Meta-model, and the architecture, is restored: all 109 Features, each as it was just before its removal. Features are the source; Targets are compiled from them. A Feature's `impacts` names the Targets it contributes to, and its *Impact on* sections and Checks become those Targets' Rules and Checks. Guidance is changed in the Feature, and the Target is recompiled. The [Features README](features/README.md) and the [Targets README](targets/README.md) say so.

2026-10-02 — 0.3.24 — Progressive elaboration and the Prototype's phases.

- Requirements work starts conceptual and descends (conceptual, structural, behavioral, detailed, implementation) only as far as the Goal needs, whatever the Strategy. The [Requirements stage](strategy/stages/requirements.md#progressive-elaboration) states it for Guided and Controlled. Controlled may require more depth, but still starts conceptually.
- The [Prototyping Strategy](strategy/prototype.md) describes its Phase 1 behavior (no Targets, light requirements, the whole application built normally on the selected stack, no simulated backend) and a phased roadmap: a prototype stack with a simulated backend is planned for Phase 2, and Phase 3 is reserved. It prefers infer, propose, visualize, and let the user correct over repeated questioning.
- Requirements and UI visualization are optional capabilities, not Strategies or gates; see Prototyping and Progressive Visualization in the MDE documentation (`docs/prototyping.md`).

2026-10-02 — 0.3.23 — Three Strategies, one file each.

`strategy/` mixed whole Strategies with the parts of one: its README was at once the folder's introduction, the Guided Strategy with its soft and strong rigor, and rules meant for every Strategy, beside a complete Prototyping Strategy and seven stage pages that only Guided used. Now each file in `strategy/` is a Strategy, and an agent reads just the one Current Work links:

- **[Prototype](strategy/prototype.md)**: discover and demonstrate; no Targets or Evidence required. Unchanged.
- **[Guided](strategy/guided.md)** (formerly Guided at soft rigor): the stages, the step loop, questions, findings, review, and user authority, with advisory controls. The Architecture choice and the release still block.
- **Controlled** (formerly Guided at strong rigor): Guided plus what changes. Controls block until satisfied or waived, open questions wait for an answer, proposed defaults need confirming, consequential work is reviewed, and a release is verified.

The stage pages moved to `strategy/stages/`. Each states Guided's behavior, with a **Controlled** line where Controlled differs, instead of soft and strong pairs. The README is gone. What `work/` may hold, which applies whatever the Strategy, moved to [Current Work](metamodel/work/progress/current-work.md#location), including the list of what never goes there. Current Work links the Strategy file and no longer records a rigor.

2026-10-02 — 0.3.22 — What belongs in `work/`.

An agent used `work/current/` as a scratch area: one-off repair scripts, test screenshots and traces under `logs/`, its own impact analyses under `reviews/`, and design decisions and elicitation notes under `notes/`. The Method had said that notes, reviews, and logs live in `work/current/` without saying what they are, and the Workbench actually keeps the user's reviews and annotations in `work/reviews/` and `work/notes/`.

- Current Work now has a Location table listing everything `work/` may hold and what writes each item: the Goal, the current work's README, status, questions, findings, release notes, the latest method-update report, the user's reviews and annotations, and `work/history/`. Nothing else belongs there.
- New Work concepts **Review** (`work/reviews/<id>.json`: a review session the user conducts in the Workbench, page statuses and notes between two commits) and **Annotation** (`work/notes/*.jsonl`: notes the user attaches to documents and page elements).
- The Strategy's Review section says reviews and annotations come from the user; the agent reads them, makes the changes, answers in Specs or questions, records what it cannot resolve as Findings, and never writes them. "Work and durable knowledge" says what never goes in `work/`: scripts (deleted after use, or kept in the App area as a project operation), test output and logs (evidence), the agent's own analyses (conclusions in findings and status, not separate reports), durable knowledge (Specs), and copies (Git).

2026-10-02 — 0.3.21 — Prototyping Strategy and deferred verification.

The active Goal selects a Method-owned Strategy: Prototyping allows direct iteration without required Targets, formal design artifacts, verification, or Evidence; Guided retains its soft/strong rigor and stage controls. Targets are optional until selected by Strategy. Guided work can commit steps pending verification and verify at a dedicated activity. Bootstrap and Method descriptions now honor Strategy authority over Target selection and Evidence.

2026-10-02 — 0.3.20 — The AI explores the aspect catalog for every concept.

The business-requirements Target gains an **Aspects** rule and checks: for the application, each entity, its attributes and relationships, its operations, and each use case, go through the catalog entries (`metamodel/aspects.json`) whose `appliesTo` matches and decide from the business need whether to declare one (with its options), leave it out, or ask with a default; never declare one to fill a checklist. The Aspect concept is rewritten as shape only: Location (the catalog; declarations in the owning concept), the structure of a catalog entry and of a declaration, and relationships; its stale mention of Method Features is gone. Domain and Use Case gain an Aspects section, as Entity already had.

2026-10-02 — 0.3.19 — Every Target in the new shape; the Features are gone.

All Targets now have one shape (Applies when, Governs, Outputs, Rules, Checks) and the remaining 79 Features are folded into them; `features/` is removed. Each Feature has one home:

- `api` (the six API Features: boundary and coverage with `// MDE` markers, contracts, validation, status codes, rule-identifying rejections, a generated and validated `openapi.yaml`, proving endpoints and rules are real); `server` (slices and layers, source trace, boundary validation, runtime scripts by role, operations map, start and health, configuration, logging, serving under a base path); `dev-setup` (`install-dev` and its readiness logs, declared dependencies); `run-app` (build and full regression); `persistence` (schema, atomic and runnable migrations, seeds, audit history, optimistic locking, proof against a real database with a schema dump), with the design halves of audit and locking in `persistence-design`; `integration` (specification, adapter isolation, ownership, reliability, tests, data conversion); `deployment` (the production runtime baseline, and container, orchestration, cloud, and reverse-proxy folders when selected); `testing` (running tests, techniques, scenarios, real-browser UI tests asserting outcomes, captured UTF-8 output with the server's own log, classification, reports, coverage), which also takes the Strategy's Testing guidance; `web-ui` (controls that act on the right object, lifecycle changes, data and display labels, business dates, states, styling, selectors, navigation, the shell, login and route guard, data sources, and the development affordances: role switcher, annotations, guided workflows); `method-change` (each layer keeps its job, consistency, versions, incoming files).
- The Carbon UI profile becomes a stack profile, `stacks/carbon-ui.md`, used by `nest-carbon`.
- The deprecated prototyping Target is removed (its facets are in `web-ui`), as are `targets/verification/` (each Target carries its own Checks) and the stale `targets/catalogue.json`. The Targets index is rewritten by area; the Method README describes Targets instead of Features.
- Evidence paths move from `reports/` and `work/current/verification/` to `evidence/tests/` and `evidence/coverage/`.

2026-10-02 — 0.3.18 — Documentation and Work: the last concepts become shape only.

The `documentation` Target is rewritten in the new shape and holds the guides' rules (as built, updated in the same step as the change, a mismatch is a Finding, real configuration, screenshots from the running application) and the release notes' (from the Git range, grouped, with reasons, limitations disclosed, the tag message, `CHANGELOG.md`), with their Checks. Its outdated outputs are dropped (per-capability docs; the diagrams belong to the requirements and UI design Targets) and its verification view is removed. The Strategy core gains **Findings and questions**: how questions are asked, kept, and resolved, and how findings are kept and closed, with rigor deciding whether open questions block. Documentation, Release Notes, Finding, and Questions keep only their structure. The requirements Target gains the review of material ambiguity before requirements are claimed complete.

With this, every type definition in the Meta-model is shape only.

2026-10-02 — 0.3.17 — Evidence: a Target of its own.

A new `evidence` Target (`targets/app/evidence.md`) holds what good evidence looks like and how to check it: the Evidence Package (written by `mde verify`, never a missing check shown as passed, only linked details, provenance on the page alone, release needs it current), test reports (not-run and skipped shown as such, every scenario naming its spec ids, server logs kept), test coverage (rows from the Specs, gaps visible), code coverage (real instrumentation, instrumented runs named, matrix from Specs and Architecture, gaps as Findings, exclusions listed), and the architecture review. The Evidence concepts keep only their content and structure. The Strategy's Testing and Release stages, its stage table, and every stack's Targets in scope include it.

2026-10-02 — 0.3.16 — Design: shape in the Meta-model, judgment in the Targets.

The four design Targets are rewritten in the new shape and hold all design judgment:

- `application-design`: what design does, policy staying in requirements, decisions and traceability (from the Strategy's Design stage), use-case realization, aspect realization, sample data, the capability index, and verifying requirements and design (from the removed Verification concept), with the interaction diagram's maintenance.
- `ui-design`: the page set and patterns, action targets (no fallback to a first record), terminal scope, list behaviors, maintenance ownership, operation coverage, the built page, the UI catalog, and the navigation diagram. The `ui-design/` and `ui-shared/` Features (page defaulting, UI catalog, page patterns, operation coverage) are folded in and removed.
- `api-design`: operations and access on entities, no design-time endpoint table; an API Contract only for outside consumers.
- `persistence-design`: storage following the entities, keys, constraints, migrations, and the physical data model diagram.

The design concepts keep only shape: the Design README says where design knowledge lives (its ownership table and the capability index), Page keeps its structure, page patterns, and composition vocabulary, Data Model its structure and Storage View, and API Contract and Integration gain explicit Locations. A new UI Catalog concept defines the one-row-per-panel inventory. The Verification concept is removed. The Strategy's Design stage keeps only its control. The design Targets' verification views are removed; Features not yet folded are listed in each Target.

2026-10-02 — 0.3.15 — The architecture Features are part of the chosen architecture.

The ten Features in `features/architecture/` are rules of the mdex-application architecture, so they fold into its topic documents in `architecture/`, each now ending with Conformance checks; the folder is gone.

- `overview.md`: capability slices, layering (capabilities talk through interfaces; UI, routes, services, repositories each in their place), explicit cross-cutting concerns, and **one request context** (correlation id, principal, transaction) established at the boundary and passed down.
- `domain-and-access.md`: transaction boundaries owned by the service layer, the identity context, authentication, and one shared access enforcer.
- `persistence.md`: the repository per capability as the persistence boundary.
- New `business-events.md`: one shared recorder, an immutable journal with delivery kept separate, recording in the business transaction (transactional outbox for publication), and the journal as evidence.

The architecture Target's conformance rule checks these; it still lists the six Features that belong to other areas. Targets, verification views, and Features that referred to the removed ones point at the topic documents.

2026-10-02 — 0.3.14 — Architecture: shape in the Meta-model, judgment in the Target.

The `architecture` Target is rewritten in the new shape. Its Rules hold how to resolve the chosen architecture and stack into Specs (moved from the Architecture concept), what the overview contains, conformance of the code, and when to create and update the diagrams the architecture relies on; its Checks cover them. The Architecture concept keeps its definition, Location, the structure of a decision, and its relationships (the chosen architecture, the stack, the diagrams); the Architecture Diagram concept loses its Maintain section. The Target lists the 16 Features it still relies on until they are folded, and its verification view is removed. Links to "Resolve selections into Specs" point at the Target.

2026-10-02 — 0.3.13 — Requirements: shape in the Meta-model, judgment in the Target.

The `business-requirements` Target is rewritten in the new shape (Applies when, Governs, Outputs, Rules, Checks). Its Rules and Checks now hold everything the requirements concepts used to say about doing them well: each concept's guidance and checks, Entity behavior, the Use Case business-transaction analysis, which occurrences qualify as business events, glossary scope, when to create a workflow, when to create and update each requirements diagram, and governed values (from the `governed-values-from-specs` Feature). The requirements concepts keep only their definition, Location (now explicit for every concept), Structure, and Relationships, and link to the Target. Its verification view is removed; the views that pointed at Entity and Use Case checks point at the Target's Checks.

2026-10-02 — 0.3.12 — The Meta-model is shape; Targets are judgment.

The OKF contract (`metamodel/README.md`) gains rule 6, *Structure only*, and a "Shape, not judgment" section: a type definition holds a concept's definition, location, structure, and relationships; what good looks like, how to write and maintain it, and how to check it belong to the Target that governs it. The Targets README is rewritten around the Target shape (Applies when, Governs, Outputs, Rules, Checks) and how the Strategy's step loop uses Targets in scope. The existing definitions have not moved yet; that follows area by area.

2026-10-02 — 0.3.11 — No more `defaults/`: `architecture/` and `stacks/`.

- `defaults/architecture/` moves to `architecture/`: the technology-independent guidance. Its `overview.md` now carries in its frontmatter the name, description, and layers of the architecture a project chooses (`mdex-application`), and `architecture/README.md` explains the folder.
- `defaults/architectures/`, which held only that one preset, is removed.
- `defaults/stacks/` moves to `stacks/`. Each stack preset now ends with `targets:`, the Targets in scope for an application on that stack, which the application records with its resolved stack and the Strategy's step loop chooses from.

The Method README, the Architecture concept, and the Strategy's Architecture stage point to the new folders.

2026-10-02 — 0.3.10 — One Strategy, by stage.

The Strategy moves from `defaults/strategies/soft.md` and `strong.md` to `strategy/`: one Strategy whose rigor, `soft` or `strong`, a project records in `work/current/README.md`.

- `strategy/README.md` is read in full: the two rigors, the control principle, the stages, the step loop, review, Work and Specs, and user authority.
- One file per stage, in order: Requirements, Architecture, Design, Build: backend, Build: frontend, Testing, Release. Each states its control at both rigors side by side and links the Targets it uses.
- The step loop uses Targets: before a step, take the Targets in scope (recorded in `specs/architecture/` when the stack is resolved) whose *applies when* matches the step; follow them; at the end, check their checks, run `mde verify`, record findings, commit. The old "Target contracts and verification gate" section is replaced by it.
- Testing instructions and Cucumber move to the Testing stage; release instructions to Release; design guidance to Design.

Bootstrap, the Method README, the Strategy concept, the start command, and the documentation point to `strategy/`.

2026-10-02 — 0.3.9 — The documentation Features are part of the Meta-model.

The six remaining Features in `features/documentation/` are removed; the folder is gone.

- Code coverage matrix → Code Coverage: one row per required operation (from the Specs), one column per Architecture layer, and each cell says whether that layer is not implemented, not tested, partly tested, tested, or not applicable. A missing layer is a Finding against the requirement; an untested one against the tests. The page also says which test runs were instrumented. The Evidence Package row gives line coverage and the gap counts.
- Operator guide → Documentation, as its Operations guide section (configuration, install, deployment, start, stop, health, troubleshooting, from the real configuration). It is `<app>/docs/operations-guide.md`, the name the concept already used.
- Capability docs → Documentation's rules: update, in the same step, the documentation a change affects (user guide sections of changed use cases, the operations guide, API documentation).
- Stale-doc detection → Documentation's rules: a guide or screenshot that no longer matches is a Finding.
- Changelog → Release Notes: give the reason for each change, and a project that keeps a `CHANGELOG.md` adds each release's notes to it.
- Evidence attachment → already covered by the Evidence Package.

The documentation and deployment Targets and their verification view link to these concepts.

2026-10-02 — 0.3.8 — The user guide explains how to perform each use case.

The user guide is organized around the use cases: getting started (purpose, roles, sign-in, navigation), then one section per use case, grouped by role, with its goal, preconditions, the steps as the user does them with a screenshot at every step, the result, and what can go wrong; then the glossary terms the user meets. This takes over the per-use-case walkthroughs (`docs/walkthroughs/`) the capability-docs Feature used to require, so the steps are written once. Screenshots live beside the guide in `<app>/docs/screenshots/<use-case>/`, preferably captured by the UI test that proves the use case. A large guide may use one page per use case under `<app>/docs/user-guide/`.

2026-10-02 — 0.3.7 — The User guide Feature is part of the Documentation concept.

The Documentation concept now defines the user guide itself: one whole-application manual for a non-technical user (purpose, sign-in, main screens, every primary task), linking to the per-use-case walkthroughs instead of repeating them, with screenshots of the running interface, plus its Checks. The Feature is removed; the documentation Target and its verification view link to the concept.

2026-10-02 — 0.3.6 — Test Report, Test Coverage, and Code Coverage are back.

They remain concepts of their own, defining the details in `evidence/tests/` and `evidence/coverage/`; the Evidence Package summarizes each in one row and links to it. They no longer carry per-file provenance: only the Evidence Package records when it was produced and from which commit.

2026-10-02 — 0.3.5 — The guides live in the App area.

The user, administrator, and operations guides ship with the product, so they live in the App area's `docs/` folder (`app/docs/`), not in the project's `docs/`, which keeps the diagrams. Documentation, the Evidence Package, bootstrap, the Method README, and the strong Strategy say so.

2026-10-02 — 0.3.4 — Evidence is one page.

`evidence/README.md`, the Evidence Package, is the page a reviewer reads: a verdict, one provenance line, a status table with a row per check (build, tests, test coverage, code coverage, architecture review, documentation) linking to the details, and the open findings. Everything else in `evidence/` is the tool output it links to; nothing else is added there.

- The Evidence area keeps two concepts: Evidence Package and Architecture Review. Test Report, Test Coverage, and Code Coverage are now rows of the package and the details they link to.
- The Evidence base concept and its per-file provenance and freshness rules are removed: only the package says when it was produced and at which commit.
- Findings move to Work (`work/current/findings.md`, [Finding](metamodel/work/feedback/finding.md)), with a summary table the package reads.
- The guides move to `docs/` ([Documentation](metamodel/shared/documentation.md)), beside the diagrams; they are part of the product, not proof of it.
- Verification moves to Work, as guidance both Strategies use.

Bootstrap, the Method README, and both Strategies describe the new layout.

2026-10-02 — 0.3.3 — Seven Features folded into the Strategy and the Meta-model.

- Design decisions log and Traceability to business specs → both Strategies, in a new "Design decisions and traceability" part of Design control: record significant choices in `specs/design/design-decisions.md`, trace every design artifact to the requirement it realizes, trace use cases by step id, and treat a nominal "traces to" line as drift.
- Business transaction analysis → the Use Case concept, as its "Business transaction" section and Checks: business condition, objects by role (driving, result, supporting, impacted), business-result goals, one trigger per use case, quantified fulfilment, and situations stated as test conditions.
- Change rationale → the Changelog Feature: entries give the reasoning, not only the change.
- Release notes → a new Work concept, Release Notes (`work/current/release-notes.md`), which becomes the release tag's message; both Strategies' release instructions point to it.
- Schema from entities and Physical data realization → the Data Model design concept, with Guidance and Checks: storage follows the entities and their Storage Views, migrations create every declared column, and APIs do not leak database details.

Targets and verification views now link to these homes. The Feature files are removed.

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
