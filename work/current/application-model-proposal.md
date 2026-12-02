# One application model — proposal for review

Status: **proposal**, 2026-10-16. Revised from the informal note "MDE Architecture: Requirements, Architecture, Design, and the Application Model". Decisions taken are marked; open issues are at the end. Related: [feature-verification-proposal.md](feature-verification-proposal.md).

## Summary

MDE keeps **one authoritative application model**. Requirements and Architecture are the inputs people write and review. **Design is a process, not a folder**: it reads the Requirements, the Architecture, the Method, and the existing Model, and creates, revises, or validates the Model. The Model is concrete: the concepts the code realizes one to one. The Application is generated from the Model (and partly driven by it at run time), and serves its own metadata from that same Model. Evidence records whether the Model and the Application meet the Requirements, the Architecture, and the Method.

> Requirements say what is needed. Architecture sets the technical structure. The Method governs the engineering and defines the Meta-model. Design turns them into the Model. The Model defines the application. The Application realizes the Model and describes itself from it. Evidence shows whether it all holds.

## Revision, 2026-11-16

The [MDE generation approach](mde-generation-approach.md), approved on 2026-11-16 after four benchmark builds, changes how the Model is produced and used. What changes here:

| Before (2026-10-16) | Now |
|---|---|
| Design is a recurring **AI** process that writes the Model (§1, §5) | **A tool, `mde design`, compiles the Model from the Requirements**, deterministically, plus a small **overlay** for what the Requirements can't say (for example a physical name or a page's grouping), authored by the agent or a person. The agent never writes the Model itself. Writing it by hand was the largest cost of the Method builds (hr-dot-net, hr-dot-net3) and pushed hr-dot-net's code toward an untyped generic pipeline |
| Design reads the existing Model because the AI is not deterministic (§2) | The compiler is deterministic, so the Model is reproducible from the Requirements and the overlay. The overlay is what is kept and built on |
| Code is generated from the Model only; the coder never opens a requirement (§6) | On a full stack the agent builds the code its own way, from the Requirements and the Architecture. What is generated from the Model is the domain-specific part of the domain-free skeleton (the roles, the baseline grants, which entity a role's person is), and later more. The Model's main readers are the Workbench, the runtime's `/meta`, the authorization, and `mde verify`'s acceptance probe |
| Until the compiler exists | A full-stack build keeps a **thin** Model: the authorization and the page set, which `mde authorization` and the page inventory already produce |
| Evidence: Requirements → Model checks, Model → Application conformance, acceptance tests (§10) | Add: `mde verify` runs the tests itself and reads only runner output, and an **acceptance probe** derived from the Requirements checks the running Application: every role allowed or refused on every operation, anonymous refused ([verify design](verify-independence-design.md)). Requirements → Model checks hold by construction once the Model is compiled |

**A conflict to resolve: configurable authorization.** Decision 16 makes authorization configurable at run time, so it must be model-driven, never compiled in (§9, rule 2). The plan generates the grants as typed code (`Grants.g.cs`). Both hold if the **roles** are generated as typed code, while the **baseline grants** are generated as data packaged read-only with the Application (part of the packaged Model, §8), and the authorization check reads the effective grants (baseline plus configuration). That keeps the contract's item 2 (no Specs read at run time) and §9. The plan is amended to say so.

Unchanged: one Model, the Meta-model in the Method, stable IDs, `/meta`, the three layers and their rules (§9), the page set in the Requirements, and decision 17 (the Model is the only source the runtime reads), now with the Model compiled rather than authored.

## 1. Responsibilities

| Part | Responsibility | Read by |
|---|---|---|
| **Requirements** | Business needs: capabilities, the conceptual entities and their relationships, use cases, business rules, roles and their Critical Success Factors, the page set | People, and the Design process; acceptance tests are written from them |
| **Architecture** | Technical structure and choices: tiers, modularity, access model, conventions, and the stack profile (languages, frameworks, libraries) | People, and the Design process; code generation reads the stack profile only |
| **Method** | Engineering knowledge: Strategies, Targets compiled from Features, verification, and the Meta-model | The AI, by role: the designer reads the requirements and design Targets, the coder the app Targets |
| **Meta-model** | Within the Method: the modeling language, the concepts and their relationships (Entity, Operation, Rule, Workflow, Page…) | The tools and the AI |
| **Design** | A process, not a store. Revised 2026-11-16: the tool `mde design` compiles the Model from the Requirements and a small overlay; the AI writes only the overlay | — |
| **Model** | The single, machine-readable, concrete specification of the application | The AI coder, the tools, the running Application, external agents through `/meta`; people through generated views |
| **Configuration** | What administrators change at run time, within bounds the Model sets: custom attributes, role grants, state machines (§9) | The running Application; administrators through its admin functions |
| **Application** | Realizes the Model in generated code, and model-driven behavior where chosen; serves its metadata from the effective model (Model plus configuration) | Users, integrations, agents |
| **Evidence** | What was verified, how, and with what result | People, and the release gate |
| **Git** | History, branching, review, tags, release identification | — |

## 2. Flow

```mermaid
flowchart TD
    R[Requirements] --> D[Design process]
    A[Architecture] --> D
    M[Method and Meta-model] --> D
    EM[(Model, as it stands)] --> D
    D -->|create / revise / validate| CM[(Model)]
    CM --> G[Generation]
    SP[Stack profile, from Architecture] --> G
    G --> APP[Application]
    CM -. served as /meta .-> APP
    R -->|acceptance tests| V[Verification]
    CM --> V
    APP --> V
    M -->|checks in the Features| V
    V --> E[Evidence]
```

The Model "as it stands" and the updated Model are the same files; they are drawn apart only to show that Design reads what is already decided. **Design(Requirements, Architecture, Method, Model) → Model.**

Reading the existing Model matters because the AI is not deterministic: designing the same requirements twice can give different aggregate boundaries or endpoint shapes. The Model is kept and built on, like a lockfile, never thrown away and regenerated.

## 3. Project structure

```text
project/
├── method/                        # Engineering knowledge, with the Meta-model
│   ├── metamodel/
│   ├── strategy/
│   ├── targets/
│   └── features/
├── specs/
│   ├── requirements/              # Business needs, by capability (as today)
│   │   └── capabilities/<capability>/...
│   ├── architecture/              # Technical decisions and the stack profile (as today)
│   └── model/                     # ONE application model, replacing specs/design/
│       ├── model.json             # Application-wide: applied Features and their realization, conventions, version
│       └── capabilities/<capability>/
│           ├── <entity>.json      # Concrete entity: storage, keys, constraints, operations, labels, messages
│           ├── pages.json         # Pages realized from the page set: fields, labels, actions
│           └── ...
├── app/                           # Generated and executable application
├── work/                          # Goal, Targets, status, questions, findings
└── evidence/                      # What was verified, and the results
```

- **`specs/model/` replaces `specs/design/`.** There is no design folder and no second copy of the model under `app/`.
- **By capability, not by kind.** The Model keeps the capability folders the Requirements use, so a capability's requirements and its model sit side by side. Views by kind (all entities, all operations, all pages) are what `/meta` and the Workbench provide.
- **Operations and rules stay with their entity**, as today. A separate `operations/` or `rules/` folder would need a reason beyond tidiness.
- **`evidence/`, not `verification/`.** Under the verification proposal the checks live in the Features, so the project holds only results.
- The exact files are illustrative; they are settled against the Meta-model (open issue B) before implementation.

## 4. Requirements and Model: no restating

Requirements keep the **conceptual** model (the business's entities, relationships, use cases, and rules, in business terms); the Model holds the **concrete** concepts derived from them. Every Model element links to the requirement it realizes **by stable ID**, and never restates it: a label, a description, or a rule's wording is taken from the Requirements when the Model is generated, not copied by hand.

Example: the Requirements say Employee's Display label is `employeeNumber fullName`. The Model holds the concrete realization (which columns label a record in lists and references, and how), derived from that line. It does not keep its own copy of the label list unless it overrides it, and an override says why.

## 5. Design as a recurring process

1. **Initial design:** build the Model from the Requirements and Architecture.
2. **Incremental design:** extend it when requirements change, one slice at a time.
3. **Redesign:** revise it when requirements or architecture change.
4. **Design validation:** check the Model's conformance and completeness without changing it.

*Revised 2026-11-16: each of these is now a run of `mde design`, the compiler; the AI changes only the overlay. See the revision at the top.*

Design is done by the AI and is not a human review step. Its output is **concrete and self-contained per slice**: everything the code for that slice needs (names, types, constraints, operations with inputs and failures, endpoints, page fields and labels, the messages users see), so the coder never has to open a requirement to finish.

## 6. Generation reads the Model only

*Revised 2026-11-16: on a full stack the agent builds from the Requirements and the Architecture; generated from the Model are the skeleton's domain-specific parts (roles, baseline grants, the role-to-entity link). See the revision at the top.*

- **Code is generated from the Model and the stack profile**, never from the Requirements or the rest of the Architecture. This keeps the Model the real source, makes every gap in it visible, and keeps the coder's context small: it carries the app Targets and its slice, not the requirements and design Targets.
- **A gap in the Model is fixed in the Model**, then coded; never coded around.
- **Acceptance tests are written from the Requirements**, so a design error is caught rather than faithfully implemented. Code and unit tests come from the Model; acceptance comes from the Requirements.
- **Design first in a build, kept in step in a prototype.** In the build Strategies a slice is designed, then coded. In Prototyping, code may lead for a visible change, and the Model is brought up to date before the slice counts as done.

## 7. Who reviews the Model

People do not read the Model's files. They review:

- the **Requirements** and **Architecture**, including the page set;
- the **running Application**;
- the Model through **generated views** in the Workbench: diagrams, page previews, the permission matrix, the operations of an entity.

The page set is approved by people and stays in the Requirements; the Model's pages realize it.

## 8. The Application serves its Model

- The deployed Application carries the Model it was built from, **read-only and fingerprinted**. It is a packaged copy, not a second source.
- **Metadata endpoints** serve the **effective model**, the Model with the configuration laid over it (§9), filtered by the caller's role, so an agent or integration sees only what it may use:
  ```http
  GET /meta               # the model's id, version, fingerprint, release
  GET /meta/entities
  GET /meta/operations
  GET /meta/rules
  GET /meta/workflows
  GET /meta/pages
  ```
- **A published interface needs more than Git.** The Model has a published JSON Schema; every element has a **stable ID** (an API name that survives a rename), separate from its label; each `/meta` response states the model version. Git gives provenance; the schema and IDs give consumers compatibility.
- **No security internals** in `/meta`: no keys, connection details, or implementation detail beyond what an authorized consumer needs.
- **Generated, and driven where it pays:** the code is generated by default; the generic parts (lists, admin, reports) may be driven by the Model at run time; whatever is configurable (custom attributes, authorization, state machines) **must** be driven by it (§9); on `mde-runtime` the prototype is fully driven by it.

## 9. Designed, configured, generated

An application has three layers of definition, each with one owner. Generation and configuration never write each other's layer, so neither can undo the other.

| Layer | What it holds | Owner | Where it lives | Changed by |
|---|---|---|---|---|
| **Designed** | The Model: entities, operations, rules, pages, the baseline grants and state machines, and **which parts are configurable, within what bounds** | The Design process | `specs/model/`, in Git | Design, then generation |
| **Configured** | What administrators change at run time, within those bounds: custom attributes, role grants, states and transitions | The application's administrators | The application's own configuration store (its database), per environment | The running application, through its admin functions |
| **Generated** | Code, schema migrations, packaged Model | Generation | `app/` and the build | Generation only; never edited by hand |

The **effective model** is the designed Model with the configuration laid over it. The application runs on it, and `/meta` serves it.

### Rules that prevent conflict

1. **Generation never writes configuration.** It builds code and migrations from the Model, never touches the configuration store, and never deletes data it did not create.
2. **What is configurable is model-driven, never generated.** A configurable part is read from the effective model at run time, not compiled into code, so regenerating the code cannot remove a configured attribute, grant, or transition. Generated code calls the model-driven part (the authorization check, the state engine, the extension fields); it never inlines their content.
3. **The Model declares each extension point and its bounds.** An entity is `extensible` or not; a state machine says which states and transitions are fixed and which can be added; an operation says which roles may never be granted it. Configuration outside the bounds is refused when it is made.
4. **Configuration refers to the Model by stable ID**, never by name or position, so a renamed attribute or state keeps its configuration.
5. **Configured names live in their own namespace**, so a later designed attribute can never collide with a custom one (as Salesforce's `__c` suffix does). A designed `region` and a custom `region` are two different things.
6. **A Model change never silently drops configuration.** When a redesign removes or narrows something configuration refers to (an entity no longer extensible, a state removed), the configuration is kept and **reported as orphaned** on deployment, for an administrator to resolve. It is never deleted by a build.
7. **Configuration has its own history**: who changed what, when, from what. It is not in Git, so the application records it, and can export it.

### What is configurable

Initially, three kinds:

- **Custom attributes.** On an entity the Model marks `extensible`, administrators add attributes at run time: a name in the custom namespace, a type, required or not, a label, a picklist where it applies. The Model generates generic storage for them once (an extension column or table per extensible entity), so adding one needs no migration and no rebuild. Lists, forms, filters, and `/meta` show them through the model-driven UI parts.
- **Authorization.** The Model holds the **baseline grants**, derived from the use cases' actors as today. Administrators change grants at run time. The Model sets the bounds: grants that may never be removed (an operation the application needs a role to keep) and grants that may never be added (an operation that must stay with one role). The authorization check is model-driven and reads the effective grants.
- **State machines.** An entity's lifecycle (its states, its transitions, the roles that may make each, the rules that guard it) moves to this category. The Requirements state the business lifecycle; the Model holds the **baseline machine**, marking the states the code or a rule depends on as **fixed** (they cannot be removed or renamed), and the rest configurable. Administrators add states and transitions, and change who may make them, within those bounds. The transitions run through a **state engine** reading the effective machine, never through generated `if` chains. A state diagram is drawn from the effective machine.

Candidates for later: picklist values, labels and help text, page layouts, validation messages, notifications. Each would follow the same rules: declared extension point, bounds, model-driven at run time.

### Configuration and the Model over time

- **Promoting configuration into the Model.** Configuration that should become part of the product (a custom attribute every customer needs) is exported and brought into the Requirements and the Model through Design. The custom attribute is then retired in favor of the designed one, with a data move the generation produces.
- **Moving configuration between environments.** Configuration exports and imports as a package referring to the Model by stable ID, checked against the target environment's Model and bounds.

## 10. Evidence

- Verification reads the Requirements, the Model, the Application, and the checks in the Features ([feature-verification-proposal.md](feature-verification-proposal.md)).
- **Requirements → Model**: the Feature checks, over the Model as a neutral fact.
- **Model → Application**: the stack-neutral conformance check, *the running Application serves the Model it was built from* (fingerprint, then every entity, operation, and page present and permissioned as modeled), plus lint and unit tests.
- **Requirements → Application**: acceptance tests written from the Requirements.
- **Configuration** is verified where it is made: the application refuses a change outside the Model's bounds. A deployment reports orphaned configuration (§9, rule 6). Evidence covers the designed baseline; the effective model of a given environment is its own concern.

## 11. Decisions

Taken:

1. **Keep** Requirements and Architecture separate from the Model; they are the inputs people own.
2. **Design is a process**, not a specification folder.
3. **One canonical Model**, in `specs/model/`, replacing `specs/design/`.
4. **The Meta-model stays within the Method.**
5. **Derive** behavior, code, and metadata from the Model wherever feasible.
6. **Git** for history and release provenance, not a version store of our own.
7. **Validate** the Model against the Requirements, Architecture, and Method; record results in `evidence/`.
8. **Code is generated from the Model and the stack profile only; acceptance tests are written from the Requirements.** *Revised 2026-11-16 (decisions 18 to 21): on a full stack the agent builds from the Requirements and the Architecture; only the skeleton's domain-specific parts are generated from the Model.*
9. **The Model links to the Requirements by stable ID and never restates them.**
10. **Every Model element has a stable ID; `/meta` is versioned and published with a schema.**
11. **Requirements keep the conceptual model**; the Model holds the concrete one (§4).
12. **Capability folders** in the Model, as in the Requirements (§3).
13. **The page set stays in the Requirements**, approved by people (§7).
14. **Three layers, one owner each:** designed (`specs/model/`), configured (the application's store), generated (`app/`); none writes another's (§9).
15. **Whatever is configurable is model-driven at run time, never generated**, and the Model declares its extension points and bounds.
16. **Configurable from the start:** custom attributes, authorization, and state machines (states and transitions); the baseline is designed, the changes are configured.
17. **The design is the source of truth, and the only source the runtime reads** (decided 2026-10-16). Everything the running application and `/meta` need is compiled into `specs/design/` (to become `specs/model/`): labels, descriptions, business types and values, rule wording and its executable condition, use case steps, role names, dashboard measures. The duplication with the Requirements is accepted for now; removing it (the Model linking instead of carrying) is a later step. Until then the checks prove the two agree. *Revised 2026-11-16: the Model is compiled by `mde design`, not authored (decision 18).*

Taken on 2026-11-16 (the [plan](mde-generation-approach.md)):

18. **The Model is compiled by a tool (`mde design`) from the Requirements and an overlay**; the agent never writes the Model, only the overlay. Revises decision 2's "AI process".
19. **Until the compiler exists, a full-stack build keeps a thin Model:** the authorization and the page set.
20. **The roles are generated as typed code; the baseline grants as packaged data** the authorization check reads, so authorization stays configurable (§9).
21. **`mde verify` checks the running Application against the Requirements** with an acceptance probe, and reads only test-runner output.

## 12. Open issues

### A. Traceability: decisions and requirements (primary)

Two traces have no settled home:

1. **Model → Requirements.** Each Model element must say which requirement (entity, use case, rule, Feature) it realizes, and each requirement must show what realizes it. Options:
   - **a. On the element:** a `realizes` field with the requirement's stable ID. One place, read by the tools and `/meta`; the reverse view is computed.
   - **b. A trace index** (`specs/model/trace.json`) mapping requirement IDs to Model elements. One file to check, but a second place to keep in step.
   - **c. Derived only**, from naming conventions. No extra data, but a renamed or merged element loses its trace.
2. **Why a decision was made.** Design explains what changed and why, but the process leaves no folder behind. Options:
   - **a. On the element:** a `rationale` on the Model element a decision shapes (why this aggregate boundary, why this lock). Stays with what it explains; survives a redesign that keeps the element.
   - **b. In `work/`:** a design log per change. Keeps history, but separated from the element.
   - **c. In Git only:** commit messages. No extra files; the reason is hard to find from the element.
   - **d. In the Architecture:** for decisions that span the application and that people should know (they are architecture, not Model).

   A likely answer combines them: application-wide decisions people should know go to the Architecture (d); a decision on one element stays on the element (a); the change history is Git (c). To be settled.

Also to settle: how a requirement's stable ID is written in the Requirements Markdown, so both traces have something to point to.

### B. The Meta-model's coverage

Before new concepts are added, review the current Meta-model for:

- entities, attributes, relationships, constraints, and named declarations (e.g. `display-label` on `entity`, which today is prose only);
- operations, rules, events, workflows, and their semantics;
- the concrete concepts the Model needs: storage (tables, keys, indexes), service operations with inputs, outputs, and failures, endpoints, page fields and labels, user-facing messages;
- authorization and externally exposed capabilities;
- extension points and their bounds (§9): `extensible` entities, fixed and configurable states, grants that may never be added or removed. Today's [state transition diagram](../../method/metamodel/requirements/diagrams/state-transition-diagram.md) is a requirements concept; under §9 the Requirements keep the business lifecycle and the Model holds the baseline machine the state engine runs;
- traceability to Requirements, Architecture, implementation, and Evidence (issue A);
- extension through imported concepts and aliases.

### C. Configuration

- **Who may configure what:** an administrator role per kind, or per capability; whether configuration needs approval.
- **Tenancy:** one configuration per environment, or per tenant within one environment.
- **Bounds per kind:** the exact fixed and forbidden parts for grants and state machines, and the allowed types and limits for custom attributes (how many, which types, whether they can be required, indexed, or referenced by a rule).
- **Custom attributes in rules and reports:** whether a configured attribute can appear in a business rule, a state transition's guard, or a report, and how that is checked.
- **Later candidates:** picklists, labels and help text, layouts, messages, notifications; which come next.
- **Prototypes:** on `mde-runtime`, whether configuration exists at all, or the prototype's user simply changes the Requirements.

### D. Migration

`specs/design/` → `specs/model/` touches `mde.json`, the Workbench tree, `mde update-app`, the Targets, and every existing application. To be planned once A and B are settled.
