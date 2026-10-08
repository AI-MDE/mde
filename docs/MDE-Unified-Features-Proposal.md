# MDE Architecture Proposal
## Unifying Features, Aspects, and Design Terms

**Product:** Method Driven Engineering (MDE)  
**Status:** Proposal — For Review (revision 6)  
**Date:** October 8, 2026  
**Reference implementation:** `ralphhanna/serviceProvider`

**Revision 6** consolidates the remaining Feature and Feature–Target concerns into this proposal for joint resolution before migration. **Revision 5** clarifies Feature invocation and execution constraints without prescribing a universal execution order or introducing a dependency engine. **Revision 4** clarifies entity-centric implementation without prescribing code generation or a universal class hierarchy. Each entity has a stack-appropriate implementation home for its attributes/types, business rules, operations, and Feature invocation. AI owns code creation according to the selected Architecture; dynamic runtimes follow the same responsibilities. Feature ordering remains a separate design question. **Revision 3** introduced Feature invocation through entity classes and the interaction example. **Revision 2** mapped the existing Aspects and Design Terms, distinguished requirements from design, and introduced individually verifiable promises.

---

## 1. Executive Summary

Method Driven Engineering currently uses three related concepts for reusable engineering knowledge: **Features**, **Aspects**, and **Design Terms**. They overlap, they need mappings between them, and an AI (or a person) must decide which one applies. This proposal consolidates all three into **one Feature concept**. What differs between them today becomes properties of a Feature (its scope, and how it is applied), not separate types.

Proposed decisions:
- Feature becomes the sole concept for reusable engineering knowledge; Aspect and Design Term cease to be independent concepts.
- Every existing Aspect and Design Term is accounted for: merged into a Feature, made a Feature of its own, or recognized as a plain property of the model (section 6).
- Each Feature declares its **level**: `requirement` (a business need on an object), `design` (a technical choice), or `work` (a rule for the work, applied by Targets). Where a need is declared and where it is realized stay separate.
- Feature identifiers become flat, descriptive, lowercase, and hyphen-separated; aliases keep the old names working during migration.
- Entity-centric implementation: an entity's stack-appropriate class or equivalent implementation unit owns or coordinates its attributes/types, business rules, operations, and applicable Feature calls (section 9). AI implements this according to the selected Architecture; MDE does not mandate a generation technique, base class, repository pattern, or dynamic-runtime exception.
- Each Feature states numbered verification **promises**; tests are tagged with the promise they prove, so evidence reports promises proven, not tags counted.
- Existing ServiceProvider behavior and tests are preserved during migration.

The goal is simpler modeling, consistent implementation, and stronger verifiability — not a new taxonomy.

## 2. Background and Problem

### Current roles

| Existing concept | Where it lives | Examples | Present responsibility |
|---|---|---|---|
| Feature | `method/features/` (142 files) | end-to-end tests, stable selectors, env contract | Rules for the work, compiled into Targets, with Verify and Audit |
| Aspect | `method/metamodel/aspects.json` (28 entries) | versioning, soft delete, bookmark, inbox, notification, audit | A business need declared on a requirement object (entity, use case, operation, relation, attribute, application), with options |
| Design Term | the application's `specs/design/catalog.json` (32 in ServiceProvider) | `concurrency.version`, `delete.deactivate`, `guard`, `sets` | A precise design behavior, applied in capability designs, implemented once, proven by `@term:` scenarios |

Record versioning shows the overlap: the requirements declare the Aspect **versioning** on an entity; the design applies the Design Term **`concurrency.version`**; Features guide how it is built and tested. They concern one engineering capability, described three times.

Consequences: duplicate descriptions, cross-catalog mappings, ambiguity about which concept to apply, and more maintenance. And the evidence counts tagged scenarios per term, which says little about which promises of that term are actually proven.

**Objective:** one coherent unit of reusable engineering knowledge, across all scopes and stages, from the need in the requirements to the evidence that it is met.

## 3. Unified Feature Concept

**Definition:** A **Feature** is a reusable, identifiable unit of engineering knowledge that guides, constrains, or contributes to the design, implementation, and verification of an application.

Features may express business capabilities on objects (bookmarks, notifications), data and behavior patterns (soft delete, optimistic concurrency), engineering rules for the work (end-to-end tests), and their verification. These are variations, not different meta-model concepts.

### Core properties

| Property | Meaning |
|---|---|
| `id` | Stable canonical identifier |
| `name` | Human-readable label |
| `description` | What the Feature provides, in plain words |
| `scope` | The kinds of object or output it applies to: application, entity, attribute, relation, operation, use case, page, or a Target's output |
| `level` | What the Feature is: `requirement` (a business need on an object, declared in the requirements), `design` (a technical choice, made in the design), or `work` (a rule for the work, applied by Targets). Exactly one per Feature |
| `parameters` | Configuration options, with defaults |
| `guidance` | When and how to apply it |
| `realizations` | Known ways to achieve it, by technology or approach |
| `promises` | Numbered verification obligations, each with an id |

Only `id`, `name`, `description`, and `scope` are universal; the rest are optional. `scope` is validated: a Feature cannot be applied to a kind of object outside it (as Aspects are validated today: `ordering` only on a relation).

### Example: a business capability (formerly an Aspect)

```json
{
  "id": "bookmarks",
  "name": "Bookmarks",
  "description": "People keep their own list of records to come back to.",
  "scope": ["entity"],
  "level": "requirement",
  "promises": {
    "own-list": "A user sees only their own bookmarks, by the record's label.",
    "toggle": "A bookmark is added and removed from the record's page.",
    "unavailable": "A bookmarked record the user can no longer see is shown as unavailable, without its label."
  }
}
```

### Example: a behavior pattern (formerly an Aspect and a Design Term)

```json
{
  "id": "optimistic-concurrency",
  "name": "Optimistic Concurrency",
  "description": "Two people editing the same record cannot silently overwrite each other.",
  "scope": ["entity"],
  "level": "requirement",
  "parameters": { "versionField": "version" },
  "realizations": ["version-column", "etag"],
  "promises": {
    "increments": "A successful write increments the version.",
    "stale-rejected": "A write with a stale version is refused with a conflict.",
    "no-silent-overwrite": "Concurrent writes never silently overwrite each other."
  }
}
```

### Example: a rule for the work (an existing Feature)

```json
{
  "id": "end-to-end-tests",
  "name": "End-to-end tests with screenshots",
  "description": "Every page operation is performed in a real browser, with a screenshot of each step.",
  "scope": ["web-ui", "testing"],
  "level": "work"
}
```

A rule for the work keeps its Markdown form, its *Impact on <target>* sections, and its *Verify* and *Audit* sections; it is compiled into Targets as today. The schema above is its front matter.

**Principle:** scope says where a Feature applies, `level` says what it is; neither creates a separate type. Three rules make `level` useful:
1. **Exactly one level per Feature.** Something that looks like both a need and a design choice is two Features: the need, and a design Feature that realizes it.
2. **The level decides where it may appear,** and `mde verify` checks it: a design-level Feature in a requirement spec is an error, and so is a requirement-level Feature a design applies that the requirements never asked for.
3. **Realizations are not Features.** A version column is the design's realization of the requirement-level `optimistic-concurrency`, not a Feature of its own.

## 4. How a Feature Is Applied

| Level | Applied when | Example | Recorded in |
|---|---|---|---|
| **work** (by Targets) | Always, for the kind of output the Target governs, at the rigor the Strategy sets | end-to-end tests, env contract | the Target (compiled from `method/features/`) |
| **requirement** | A business need on a requirement object, grounded in the business | "Customers can be bookmarked"; "Service requests are versioned" | the requirement object's spec (entity, use case, operation, relation, application) |
| **design** | A technical choice the design makes, not a business need | restricted delete, foreign-key indexes, polymorphic reference | the capability design |

A Feature applied by the requirements is **realized** by the design: the requirements say *what* is needed (with its options), the design says *how* (the realization), and the application records which component implements it. A Feature never moves a business need out of the requirements into the design, and never puts a technical choice into the requirements.

## 5. Naming Convention

Dotted names such as `concurrency.version`, `delete.deactivate`, and `primary.one` imply a `category.variant` hierarchy that was never defined: parent and child, alternatives, or just groups? And the Aspects use a third style (`softDelete`, `saveForLater`).

**Proposal:** flat, descriptive, lowercase, hyphenated identifiers, with a separate display name. Where the old name carried a realization (`ordering.dense`, `hierarchy.adjacency`), the Feature is named for the need (`ordering`, `hierarchy`) and the realization becomes a parameter or a realization (`numbering: dense`, `adjacency-list`).

Rules: lowercase letters, numbers, and hyphens; established terminology; unique and stable; no implied grouping or technology. The display name can evolve independently. Categories are optional metadata for discovery (Engineering, Application, Data, Collaboration, Security, UI, Integration, Verification), not inheritance.

Historical aliases are kept for migration and imports; new references use only canonical identifiers:

```json
{
  "concurrency.version": "optimistic-concurrency",
  "versioning": "optimistic-concurrency",
  "delete.deactivate": "soft-delete",
  "softDelete": "soft-delete",
  "saveForLater": "save-for-later"
}
```

## 6. What Each Existing Aspect and Design Term Becomes

Every Aspect and Design Term is accounted for. Of the 28 Aspects and 32 Design Terms: **7 overlap and merge**, **17 Aspects** and **13 Design Terms** become Features of their own, and **4 Aspects** and **12 Design Terms** are not Features but plain properties of the model (section 8). That is **37 Features** for objects in place of 60 entries in two catalogs, alongside the existing Features for the work.

### 6.1 Overlaps: one Feature where there were two entries

| Aspect | Design Term | Feature | Level |
|---|---|---|---|
| `versioning` | `concurrency.version` | `optimistic-concurrency` | requirement |
| `softDelete` | `delete.deactivate` | `soft-delete` | requirement |
| `pagination` | `read.paged` | `pagination` | requirement |
| `ordering` | `ordering.dense` | `ordering` (parameter `numbering: dense`) | requirement |
| `hierarchy` | `hierarchy.adjacency` | `hierarchy` (realization `adjacency-list`) | requirement |
| `authorization` | `access.principal` | `role-based-access` | requirement |
| `stateMachine` | `state.compare` | `state-machine` (its promise: an action applies only from its allowed states) | requirement |

### 6.2 Aspects that become Features of their own

These are mostly capabilities a business asks for by name. None has a Design Term today; each gains realizations as applications build them (the Workbench already realizes `bookmarks` and `annotations`).

| Aspect | Feature | Scope |
|---|---|---|
| `audit` | `audit-trail` (options: created, createdBy, updated, updatedBy, history) | entity |
| `bookmark` | `bookmarks` | entity |
| `saveForLater` | `save-for-later` | entity, use case |
| `share` | `sharing` | entity |
| `inbox` | `inbox` | application |
| `outbox` | `outbox` | application |
| `messaging` | `messaging` | application, entity |
| `assign` | `assignment` | entity, use case |
| `follow` | `following` | entity |
| `comment` | `comments` | entity |
| `annotations` | `annotations` (option: sharing) | application |
| `mention` | `mentions` | entity |
| `notification` | `notifications` | entity, operation, use case |
| `search` | `search` | entity |
| `tags` | `tags` (options: vocabulary, scope) | entity |
| `attachment` | `attachments` | attribute |
| `async` | `asynchronous-operation` | operation, use case |

### 6.3 Design Terms that become Features of their own

| Design Term | Feature | Scope | Level |
|---|---|---|---|
| `concurrency.lastWrite` | `last-write-wins` | entity | design |
| `delete.restrict` | `restricted-delete` | entity | design |
| `history.status` | `status-history` | entity | requirement |
| `journal.business` | `business-journal` | entity | requirement |
| `primary.one` | `single-primary` | relation | requirement |
| `record.immutable` | `immutable-record` | entity | requirement |
| `scope.own` | `own-records-only` | entity | requirement |
| `transaction.aggregate` | `aggregate-transaction` | operation | design |
| `reference.polymorphic` | `polymorphic-reference` | relation | design |
| `write.patch` | `partial-update` | application | design |
| `errors.standard` | `standard-errors` | application | design |
| `naming.snake` | `storage-naming` | application | design |
| `index.foreignKeys` | `foreign-key-indexes` | application | design |

### 6.4 Not Features: properties of the model

| Aspect or Design Term | Becomes |
|---|---|
| Aspects `unique`, `required`, `generated`, `display`; Terms `unique`, `check`, `index`, `display.label` | Properties of an attribute or an entity in the model (a unique key, a required attribute, a generated value, the display label, a check constraint, an index) |
| Terms `guard`, `sets`, `records`, `delegates`, `locks`, `decision`, `input.default`, `internal` | The vocabulary of an operation in the capability design: the rule it checks (`guard: request-complete`), the values it sets, the inputs it keeps, the operations it delegates to |

Section 8 explains why.

## 7. Where Features Are Recorded

### The Method's Feature Catalog

The Method is the authoritative source of Feature meanings, parameters, realizations, and promises, without application-specific framework choices.

- **Rules for the work** stay in `method/features/<area>/*.md`, as today, compiled into Targets.
- **Features for objects** (the former Aspects and Design Terms) join them in `method/features/`, as Markdown with the front matter of section 3 (for example `method/features/data/soft-delete.md`, `method/features/collaboration/bookmarks.md`), with an index generated from them. `method/metamodel/aspects.json` is retired once every reference has moved.

### Requirements: the need

A requirement object applies the Features it needs, with options, by canonical id:

```markdown
## Features

- bookmarks
- optimistic-concurrency
- audit-trail: created, createdBy, updated, updatedBy
```

Each is grounded in a business need; an unclear need is an open question, as Aspects are today.

### Design: the realization, and the technical choices

The capability design realizes each Feature the requirements applied, and applies the technical Features it chooses:

```json
{
  "entity": "ServiceRequest",
  "features": {
    "optimistic-concurrency": { "realization": "version-column" },
    "status-history": {},
    "restricted-delete": {}
  }
}
```

An empty object means the default configuration. Defaults may be set at application, entity, or operation scope, defined once and resolved deterministically.

### The application's catalog: what is implemented

`specs/design/catalog.json` keeps one responsibility: the Features this application uses, the realization chosen for each, and the component that implements it:

```json
{
  "type": "feature-catalog",
  "features": {
    "optimistic-concurrency": { "realization": "version-column", "implementedBy": "app/backend/src/engine/terms/concurrency.ts" },
    "soft-delete": { "realization": "deactivated-at-column", "implementedBy": "app/backend/src/engine/terms/delete.ts" }
  }
}
```

It does not redeclare meanings. **Definition and application are distinct:** 40 entities using Optimistic Concurrency are one Feature definition and 40 applications.

## 8. Avoid a New Programming Language

Forcing every design sentence into a Feature risks hundreds of narrowly useful constructs and a language to maintain. Two kinds of today's entries are better as plain properties:

- **Constraints and presentation** (`unique`, `required`, `generated`, `display`, `check`, `index`, `display.label`) are properties of an attribute or entity. They have no options, no realizations to choose between, and nothing to verify beyond the schema; the model already holds them.
- **The verbs of an operation** (`guard`, `sets`, `records`, `delegates`, `locks`, `decision`, `input.default`, `internal`) describe how one operation is composed. A guard names a business rule, which belongs to the requirements; `sets` lists values. They are the design's vocabulary for an operation, defined once in the design catalog's meta-model, not Features.

**Rule:** use Features for recurring engineering knowledge; use capability designs to compose Features and state application-specific decisions; keep business rules in the requirements. "The scheduling service retrieves technician availability before checking eligibility" is a design decision, not a Feature.

## 9. Realizations and Entity-Centric Implementation

A Feature states **what behavior means**; a realization states **how the selected Architecture achieves it**. The Method defines reusable Feature meanings and verification promises without prescribing an implementation technology or a code-generation mechanism. AI is responsible for the code appropriate to the chosen stack.

### 9.1 Entity responsibility

Each entity has a coherent, stack-appropriate **implementation unit**, normally an Entity Class, responsible for holding or coordinating:

- Its attributes and exported types or data contracts, as appropriate to the stack.
- Its business operations and entity-specific business rules.
- Its applicable Features, invoking shared Feature implementations rather than copying reusable behavior.
- The entity's validation, lifecycle behavior, and interactions with other entities.

For example, a ServiceRequest entity implementation may expose its status, customer reference and version; execute `submit`, `assign` and `complete`; enforce technician qualification; and invoke optimistic concurrency and status history. Its internal organization is chosen by AI in accordance with the Architecture.

**Entity-centric does not mean that every rule or data field must be implemented directly inside one class.** The entity implementation is the coherent place to find and coordinate that behavior. It may delegate persistence, shared Features, and cross-entity coordination to stack-appropriate components.

### 9.2 Feature invocation and reuse

An entity applies Features explicitly in its specifications. The implementation of that entity invokes the applicable Feature behavior at the appropriate points in its operations. The code implementing a reusable Feature should normally be shared rather than duplicated across entities.

Illustrative TypeScript only—not an MDE-prescribed template:

```ts
class ServiceRequest {
  // Entity attributes, types, and business operations as appropriate.

  async submit(ctx: Context) {
    await this.assertSubmissionRules(ctx);         // entity-specific business rules
    await concurrency.assertCurrent(ctx, this);    // shared Feature implementation
    // Perform the approved transition using the selected Architecture.
    await history.recordTransition(ctx, this);     // shared Feature implementation
  }
}
```

This example expresses **responsibility and invocation**, not mandatory method signatures or an approved call order. Exact validation/authorization order, transaction boundaries, error handling, post-commit reactions and cross-entity operations must be defined by the selected Architecture and the relevant Feature contracts. **Ordering is governed by Feature guarantees and operational dependencies rather than one universal sequence; see section 9.3.**

### 9.3 Feature invocation and execution constraints

Features describe **when their behavior must apply** and any guarantees needed for correct interaction with entity operations and other Features. They do not mandate a universal event-hook framework or fixed global execution order.

An entity's implementation coordinates the applicable Features alongside its own business rules and operations. AI chooses the sequence and mechanics appropriate to the selected Architecture while preserving stated constraints.

| Constraint | Example |
|---|---|
| Before | Authorization is established before a protected change. |
| After | Status history reflects a successful state transition. |
| Atomic | A transition and its required history records commit or roll back together. |
| After commit | Notifications are dispatched only for committed business events. |
| Dependency | An approval action requires an authorized principal. |

These are **behavioral conditions**, not new Feature types or a prescribed ordering language. Constraints may be recorded in the Feature's guidance or contract using clear prose. MDE should not introduce a separate Feature dependency engine until a concrete need justifies it.

For a ServiceRequest submission, authorization, concurrency checking, business guards, transition persistence and status history must interact correctly; the exact implementation sequence is a stack-specific design choice subject to the above guarantees. Verification establishes the observable results, including failures and rollback behavior, rather than inspecting a mandated order of method calls.

### 9.4 Stack-specific architecture and AI implementation

| Concern | MDE responsibility | Selected Architecture / AI responsibility |
|---|---|---|
| Entity | Require a coherent implementation home for attributes/types, operations, business rules and Feature invocation | Choose an idiomatic class/module/service structure for the stack |
| Feature | Define reusable meaning, applicability and promises | Implement and reuse the selected realization |
| Persistence | Require correct behavior and verification | Choose repositories, SQL, persistence services, runtime storage or other stack mechanisms |
| Lifecycle / events | Define applicable behavior and promises | Decide how hooks, methods, handlers or equivalents are wired |
| Transaction / delivery | State required guarantees where applicable | Choose and implement appropriate transactional and event-delivery mechanisms |
| Code creation | No universal generation prescription | AI writes or generates code in the manner appropriate to the stack |

For NestJS/TypeScript, AI may choose entity classes together with services and repositories. Other stacks may use different structures. A metadata-driven or dynamic runtime is **not exempt**: it must satisfy the same entity responsibilities and Feature obligations, realized appropriately for that runtime. MDE neither mandates a generic engine nor requires replacing one.

A base Entity class, generic repository, fixed hook vocabulary, unit-of-work pattern, transactional outbox and generated entity-class templates are **possible architecture choices**, not universal obligations imposed by the Feature concept.

### 9.5 What verification establishes

Verification checks the observable contract rather than enforcing one code layout:

- Each specified entity operation and relevant business rule is implemented and tested as required by Strategy.
- Each applied Feature has a compatible realization and its applicable promises have supporting evidence.
- Reusable Feature behavior is not unnecessarily reimplemented independently per entity.
- Entity behavior follows the selected Architecture's requirements, including its transaction, security and lifecycle guarantees.
- Essential Feature invocation conditions are respected (before/after, atomic, after-commit, and dependencies), without requiring one prescribed call sequence.

Static checks may validate implementation wiring when the selected Architecture makes it inspectable. **Do not require a fixed class name, feature-call marker, hook method, repository path, or generation workflow across all stacks.**

## 10. Relationships to Existing MDE Concepts

| Concept | Responsibility |
|---|---|
| Requirements | Business entities, rules, relationships, use cases, and the Features they need |
| Architecture | Technology structure, components, stacks, and interactions |
| Features | Reusable engineering knowledge: meanings, parameters, realizations, promises |
| Targets | What good output looks like, composed from all the Features: rules for the work, and the short guidance of each Feature for objects |
| Design | Realizes the requirements within the architecture, with the Features' realizations and its own technical Features |
| Strategy | Orchestrates the work and the verification rigor |
| Evidence | Shows which promises of each applied Feature are proven |

```text
Requirements (needs, with Features) ---> Design <--- Architecture
                                            |
                                 Realize Features, choose technical ones
                                            |
                                       Application
                                            |
                            Verification: promises, by tests
                                            |
                                         Evidence

Targets apply the Features for the work; Strategy governs rigor.
```

## 11. Verification and Evidence

A Feature states numbered **promises**, each with an id. A test proves a promise, not a Feature, and is tagged with it:

```gherkin
@feature:optimistic-concurrency/stale-rejected
Scenario: A stale write is refused
```

Existing `@term:concurrency.version` tags migrate to the promise they actually exercise. Evidence then reports, for each applied Feature, **the promises proven out of the promises it makes**, such as "optimistic-concurrency: 3 of 3 promises proven on ServiceRequest", instead of a count of tagged scenarios. ServiceProvider's current evidence (32 applied terms, 45 passing scenarios) is valuable, but migration must not mistake a tag count for the contract being covered.

Rules for the work keep their *Verify* (proven by `mde verify`) and *Audit* (judged by a second agent) sections; their promises are those Verify questions.

**Strategy retains control of rigor.** A Prototype may verify little; Guided and Controlled require the promises of every applied Feature; a stricter Strategy may demand security, failure, concurrency, and performance promises. Features define the promises available; Strategy decides which are required.

## 12. Repository Impact

### Method
- `method/features/`: add the Features for objects (sections 6.1 to 6.3) with the section 3 front matter; give the existing rules for the work the same front matter (`id`, `name`, `description`, `scope`, `level: work`), keeping their Impact, Verify, and Audit sections.
- Feature meta-model: one concept, the schema of section 3, with scope validation.
- Retire `method/metamodel/aspects.json` and the Aspect vocabulary; revise the Design Catalog concept (`method/metamodel/design/design-catalog.md`) to the selection-and-realization catalog of section 7, plus the operation vocabulary of section 8.
- Requirements concepts: a requirement object's *Features* section replaces its *Aspects* declarations.
- The alias table (section 5), kept until every application has migrated.

### Tools
- The Feature compiler (`compile-targets.mjs`) reads the new front matter and compiles every Feature into the Targets, once, as today: rules for the work, and the guidance of each Feature for objects. A Feature for objects keeps its compiled text short (its meaning, a line or two per Target, its promises; about 0.6–0.8 KB) and its implementation in code (section 9), so the Targets grow by roughly 20–25 KB for all 37, not by a third. The architecture and the Strategy select the Targets, as they do now.
- `mde verify`: the Design and Design-terms checks become a **Features** check (every applied Feature valid for its scope, realized, implemented once, and its promises proven); the storage design's `aspect:` column marker becomes `feature:`.
- The Workbench's catalog views and the design document views read Features.
- `mde update-app` migrates an application's references through the aliases.
- Architecture-specific implementation guidance and verification of entity responsibilities and applied Feature promises; no universal entity-class generator or mandated repository call path.

### Application specifications (ServiceProvider)
- Requirements: Aspect declarations become *Features*.
- `specs/design/catalog.json` becomes the selection and realization catalog; capability designs use canonical ids.
- Tests: `@term:` tags become `@feature:<id>/<promise>`.
- Its entity implementations are aligned with the entity-centric responsibility of section 9, using the selected stack's Architecture. Preserve or adapt its generic engine, repositories, and shared Feature functions as the Architecture warrants; no automatic replacement with generated entity classes is required.

## 13. Proposed Migration Plan

**Phase 1 — Concept:** approve the unified Feature, `level`, scope, naming, aliases, and the section 6 mapping; update the Meta-model and its documentation.

**Phase 2 — Catalog:** write the Features for objects into `method/features/` (meanings, parameters, realizations, promises), from today's Aspect and Design Term definitions, losing no meaning; add the front matter to the rules for the work.

**Phase 3 — Tools:** compiler, `mde verify` (the Features check, promises proven), Workbench views, and `mde update-app` migration.

**Phase 4 — ServiceProvider:** migrate requirements, catalog, capability designs, and test tags; align entity implementations and Feature invocation with the selected Architecture; run the full suite; the evidence shows promises proven per applied Feature.

**Phase 5 — Cleanup:** retire `aspects.json`, the Design Term vocabulary, and the `@term:` and `aspect:` forms once nothing refers to them.

Do not move to the next phase because files were renamed; move when meaning and behavior are shown to be preserved.

## 14. Acceptance Criteria

The proposal succeeds when:

1. One Feature concept remains in the Meta-model.
2. Every Aspect and Design Term is represented without lost meaning: as a Feature, merged into one, or as a model property, as section 6 lists.
3. Business needs are declared in the requirements and realized in the design; technical choices stay in the design.
4. Scope is validated, and each Feature declares one `level` (requirement, design, or work), which decides where it may be applied.
5. Feature meanings are technology-independent; realizations carry the technology.
6. Canonical identifiers are flat, readable, and stable; aliases enable controlled migration.
7. Rules for the work still compile into Targets, with their Verify and Audit sections.
8. Every entity has a stack-appropriate implementation home for its attributes/types, operations, business rules, and applied Feature invocation; implementation details follow the selected Architecture.
9. Evidence reports promises proven per applied Feature, not tag counts.
10. ServiceProvider keeps its behavior, and its suites still pass.
11. Strategy continues to govern verification rigor.
12. The model is simpler to navigate and explain.

## 15. Architectural Principles

1. **One concept, three levels.** Features absorb Aspects and Design Terms; each is a requirement, a design, or a work Feature.
2. **Define once, reuse everywhere.** One authoritative meaning per Feature.
3. **The need in the requirements, the realization in the design.**
4. **Separate meaning and realization.** Meanings transcend technology.
5. **Simple identifiers.** No hierarchy hidden in punctuation.
6. **Not everything is a Feature.** Constraints and an operation's verbs are properties of the model.
7. **Verify promises, not tags.** Evidence shows what each applied Feature has proven.
8. **Entity-centric behavior.** Each entity has a coherent implementation home for operations, rules, attributes/types and Feature invocation, realized according to the selected Architecture.
9. **Avoid unnecessary abstractions.** Add fields and categories only when needed.

## 16. Additional Feature and Target Review Items (Open)

These items consolidate the Feature-related recommendations from the broader Method review. **They are questions and migration requirements, not approved decisions.** Resolve them within this proposal rather than tracking them as unrelated architectural concerns.

### 16.1 Feature classification: intrinsic level or application context?

The current proposal assigns exactly one `level` (`requirement`, `design`, or `work`) to each Feature and treats a need and its technical realization as potentially separate Features. This risks recreating overlapping definitions: optimistic concurrency may be an explicit business requirement in one application but a technical design choice in another.

**Alternative for review:** define each Feature once, independently of where it is used; record requirement/design/work context on the **application** of that Feature. Preserve the distinction between a business need and its chosen technical realization without necessarily creating two Feature identities.

**Decision required:** retain the current intrinsic `level` scheme or adopt usage-context classification. Reconcile sections 3–7, the mapping table, validation rules, and acceptance criteria once decided.

### 16.2 Feature-to-Target compilation and selection

Today, `method/features/` supplies guidance compiled into Targets by `compile-targets.mjs`. Unified Features will also include object capabilities such as bookmarks, soft delete, and optimistic concurrency. Compiling every new Feature's guidance into every related Target could bloat AI context and make an unapplied capability look mandatory.

**Proposed constraint for review:** Target compilation should remain selective and relevant to the Goal, applicable output, and applied Features. Work-oriented engineering guidance may contribute general Target rules; object-level Feature obligations should be surfaced when selected or applied to an entity, operation, or other object. Do not activate an optional capability merely because it exists in the Method catalog.

Retain short, consumable compiled guidance; avoid requiring the AI to load the entire source catalog each session. Specify how `impacts`, the Target compiler, Strategy selection, and application-level Feature application interact, and verify that irrelevant guidance does not leak into active Targets.

### 16.3 Strategy, Target, Feature, and Evidence authority

Preserve a single owner for each decision:

| Concern | Owner |
|---|---|
| Whether an activity or verification is required, when it occurs, and its rigor | Selected Strategy |
| What makes a kind of output sufficient, including coverage criteria | Applicable Target |
| What an individual reusable capability must guarantee | Feature and its promises |
| What the application selected or decided | Requirements and Design Specs |
| What was actually demonstrated or tested | Evidence |

In particular, reconcile any testing obligations stated directly in Guided/Controlled Strategy prose with the relevant Testing Targets. Strategy can require a testing baseline without duplicating or silently changing detailed quality criteria. Targets must not create independent workflow gates.

### 16.4 Coordinated migration across the Method

The unified proposal is not yet implemented. Existing Method assets still legitimately reflect the current separate vocabulary, notably:

- `method/metamodel/design/design-catalog.md`: application-specific dotted Design Terms.
- `method/metamodel/aspects.json`: separate Aspects.
- `method/features/README.md`: work guidance compiled into Targets.
- `method/bootstrap.md`: ordinarily directs agents to compiled Targets rather than source Features.
- Target compiler, `mde verify`, application catalog references, and Workbench presentation.

When implementation is authorized, update the Meta-model, catalog contracts, compiler, bootstrap reading rules, validation/verification, and relevant docs **coherently**. Maintain backward-compatible aliases and evidence integrity during migration; do not declare consolidation complete merely because names have changed.

### 16.5 Acceptance for these review items

Before considering the unified Feature migration complete:

1. Feature classification has one documented, non-duplicative rule, including the treatment of a Feature used at different stages.
2. Target compilation and AI reading are selective; catalog membership never implicitly selects a Feature for an application.
3. Strategy, Targets, Features, Specs, and Evidence have no competing authorities for the same control or obligation.
4. Existing Method references and ServiceProvider specifications are migrated together, with compatible aliases and passing verification where applicable.

---

## 17. Conclusion

ServiceProvider's design catalog shows that structured design knowledge can drive consistent behavior and verification; the Aspect catalog shows that business needs on objects can be declared and checked; the Features show how rules for the work reach every output. Unifying them makes that knowledge one vocabulary, from the need to the evidence.

> A Feature is a reusable unit of engineering knowledge. Targets, requirements, and designs apply it; designs realize it; tests prove its promises; evidence shows them.

**Recommendation:** approve the unified Feature model, the mapping of section 6, and the naming convention before changing implementation code. This paper is a proposal, not authorization to perform the migration.
