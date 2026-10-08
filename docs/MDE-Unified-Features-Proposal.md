# MDE Architecture Proposal
## Unifying Features, Aspects, and Design Terms

**Product:** Method Driven Engineering (MDE)  
**Status:** Proposal — For Review (revision 3)  
**Date:** October 8, 2026  
**Reference implementation:** `ralphhanna/serviceProvider`

**Revision 3** adds how Features are invoked: one entity class per entity, its event methods calling the Feature functions, over a generic repository, with an interaction diagram (section 9). **Revision 2** carried the Aspects through the whole proposal: every one of the 28 Aspects and 32 Design Terms is mapped (section 6), where a need is declared and where it is realized are separated (section 7), the model properties that are not Features are named (section 8), and verification promises get identifiers so evidence can count them (section 11).

---

## 1. Executive Summary

Method Driven Engineering currently uses three related concepts for reusable engineering knowledge: **Features**, **Aspects**, and **Design Terms**. They overlap, they need mappings between them, and an AI (or a person) must decide which one applies. This proposal consolidates all three into **one Feature concept**. What differs between them today becomes properties of a Feature (its scope, and how it is applied), not separate types.

Proposed decisions:
- Feature becomes the sole concept for reusable engineering knowledge; Aspect and Design Term cease to be independent concepts.
- Every existing Aspect and Design Term is accounted for: merged into a Feature, made a Feature of its own, or recognized as a plain property of the model (section 6).
- Each Feature declares its **level**: `requirement` (a business need on an object), `design` (a technical choice), or `work` (a rule for the work, applied by Targets). Where a need is declared and where it is realized stay separate.
- Feature identifiers become flat, descriptive, lowercase, and hyphen-separated; aliases keep the old names working during migration.
- Features are invoked one way: every operation runs through the entity's class, whose event methods (`beforeUpdate`, `afterTransition`, `onQuery`, `afterCommit`…) call the Feature functions it applies, in its own order, over a generic repository (section 9). The Method gives the contract; the AI writes the code.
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

## 9. Realizations and How They Are Invoked

The Feature states **what the behavior means**; a realization states **how the chosen architecture achieves it**. Optimistic Concurrency may be realized by a PostgreSQL version column, an ETag, a framework facility, or the MDE runtime. The application chooses a compatible realization, and one shared implementation serves every entity that applies the Feature.

Knowing what to implement is half of it; the other half is **who calls it**. A Feature function nobody invokes realizes nothing, and one invoked by hand in some places and not others realizes it partly. This section fixes the pattern.

### 9.1 The pattern: one entity class per entity, over a repository

| Layer | Pattern | Class (ServiceProvider example) | Responsibility | Never |
|---|---|---|---|---|
| Route | Controller | `ServiceRequestRoutes` | Maps an HTTP request to an entity class's operation, and its result or refusal to the response | Holds business logic, or touches a repository |
| Entity class | Domain service per entity, extending a base class (template method) | `ServiceRequest extends Entity` | The entity's operations; at each step of an operation, an **event method** that calls the Feature functions the entity applies, in the order it chooses | Writes SQL |
| Base entity class | Template method | `Entity` | The flow of every operation (inputs, transaction, read, write, errors), calling the event methods at fixed points; no Feature-specific code | Knows any Feature |
| Feature functions | Shared module per Feature realization | `concurrency.assertCurrent`, `history.appendStatus`, `softDelete.activeOnly` | One Feature's behavior, written once, used by every entity that applies it | Is called from anywhere but an entity class's event method |
| Repository | Repository, one generic class parameterized by the entity's model | `Repository<ServiceRequest>` | Reads and writes the entity's rows; builds SQL from the model | Holds business behavior, or is called from outside the entity-class path |
| Transaction | Unit of Work | `ctx` (the operation's context: its transaction, its principal) | One transaction per operation, passed to every call | Is opened by a Feature function |
| Outbox | Transactional outbox | `outbox` table | Business events, written in the same transaction | Delivers anything itself |
| Dispatcher | Event dispatcher, after commit | `Dispatcher` | Delivers committed business events to the handlers of the Features that react to them | Runs inside the operation's transaction |

Records are plain data (a row as an object), not Active Record: the entity class has the behavior, the repository has the persistence, and neither is the other.

**The rule:** every write goes through an entity class. Routes, use-case services that span several entities (each entity class called with the same `ctx`, so one transaction), and background jobs call entity classes. Repositories are called only on the entity-class path: by an entity class, or by a Feature function it calls with the same `ctx` (status history writes its row this way, step 22 of the diagram). Nothing writes to the database another way.

### 9.2 Event methods: the operation's events, in the entity class

The base class runs each operation and calls, at fixed points, methods named for the event; by default they do nothing:

| Event method | When | Typical Feature calls |
|---|---|---|
| `beforeCreate`, `beforeUpdate`, `beforeTransition`, `beforeDelete` | Inside the transaction, before the write | `concurrency.assertCurrent`, `stateMachine.assertFrom`, `immutable.assertMutable`, `guard` checks |
| `onDelete` | In place of the delete | `softDelete.deactivate`, `restrictedDelete.assertUnreferenced` |
| `onQuery` | Building a list or a read | `softDelete.activeOnly`, `scope.ownRecordsOnly`, `pagination` |
| `afterCreate`, `afterUpdate`, `afterTransition` | Inside the transaction, after the write | `history.appendStatus`, `journal.append`, `primary.settle`, `ordering.renumber` |
| `onSchema` | Generating the migration | `concurrency.versionColumn`, `softDelete.deactivatedAtColumn` |
| `afterCommit` | After the transaction commits | Nothing in the operation's path: business events go to the outbox, and reactions (notifications, inbox, search) run from the dispatcher |

An entity class overrides the events it needs and calls the Feature functions itself, in the order it chooses:

```ts
class ServiceRequest extends Entity {
  async beforeTransition(ctx, change) {
    await concurrency.assertCurrent(ctx, change);   // MDE: optimistic-concurrency
    await stateMachine.assertFrom(ctx, change);     // MDE: state-machine
  }
  async afterTransition(ctx, change) {
    await history.appendStatus(ctx, change);        // MDE: status-history
    await journal.append(ctx, change);              // MDE: business-journal
  }
  onQuery(ctx, query) {
    return scope.ownRecordsOnly(ctx, softDelete.activeOnly(query));  // MDE: own-records-only, soft-delete
  }
}
```

Debugging is reading one file: the entity's class shows what happens, in what order, and a stack trace names the entity and the step.

Two kinds of Feature follow from this:
- **Features that shape the operation** (optimistic concurrency, soft delete, guards, single primary, ordering, own records only, immutable record, status history, audit trail) are called from the in-transaction event methods. They may change the operation or refuse it, and a refusal rolls everything back.
- **Features that react to what happened** (notifications, inbox and outbox, messaging, mentions, following, search indexing, integration) handle business events after commit. A failing reaction never undoes the operation. The business events are those the requirements' [Business Events](../method/metamodel/requirements/business-event.md) name.

A Feature declares which kind it is, and, for a shaping Feature, the event methods it is called from.

### 9.3 Interaction: submitting a service request

```mermaid
sequenceDiagram
    autonumber
    actor User as Dispatcher (user)
    participant Page as Service request page
    participant Route as ServiceRequestRoutes
    participant SR as ServiceRequest (entity class)
    participant Base as Entity (base class)
    participant F as Feature functions
    participant Repo as ServiceRequest repository
    participant DB as Database
    participant Outbox
    participant Disp as Event dispatcher (after commit)
    participant Notify as Notifications handler

    User->>Page: Submit
    Page->>Route: POST /api/service-requests/:id/submit { version }
    Route->>SR: submit(ctx, id, input)
    SR->>Base: runTransition(ctx, 'submit', id, input)
    Base->>DB: begin (Unit of Work: ctx)
    Base->>Repo: findForUpdate(ctx, id)
    Repo->>DB: SELECT … FOR UPDATE
    DB-->>Repo: row
    Repo-->>Base: record
    Base->>SR: beforeTransition(ctx, change)
    SR->>F: concurrency.assertCurrent(ctx, change)
    alt stale version
        F-->>SR: Conflict
        SR-->>Base: Conflict
        Base->>DB: rollback
        Base-->>Route: 409 Conflict (standard error)
        Route-->>Page: 409, with the current record
    else current
        SR->>F: stateMachine.assertFrom(ctx, change)
        Base->>Repo: update(ctx, id, values, version + 1)
        Repo->>DB: UPDATE … WHERE id = ? AND version = ?
        Base->>SR: afterTransition(ctx, change)
        SR->>F: history.appendStatus(ctx, change)
        F->>DB: StatusHistory repository: insert(ctx, …)
        SR->>F: journal.append(ctx, change)
        Base->>Outbox: ServiceRequestSubmitted (same transaction)
        Base->>DB: commit
        Base-->>Route: the record, in its new state
        Route-->>Page: 200
        Disp->>Outbox: read committed events
        Disp->>Notify: ServiceRequestSubmitted
        Notify->>Notify: notify the assigned manager
    end
```

What the diagram fixes:
- The route only maps; the **entity class** decides which Features run and in what order; the **base class** owns the flow and the transaction; **Feature functions** do one Feature's work; the **repository** is the only thing that speaks SQL.
- Everything up to the commit is one transaction: a refusal anywhere rolls it back, and no history or journal row survives a failed submit.
- Reactions run after the commit, from the outbox; a failure there is retried, and never undoes the submit.

### 9.4 Generated, then owned

The entity classes are **generated from the Specs**: each starts as exactly the calls for the Features its entity applies, in a default order, each marked with its Feature (`// MDE: optimistic-concurrency`). The AI, or a person, may then reorder the calls or add logic specific to that entity, in that class; that is where an entity's behavior is read and debugged. Feature functions are never copied into entity classes: each is written once.

### 9.5 The Method gives the contract; the AI writes the code

The Method stays technology-neutral. It defines, for every Feature: its meaning, its promises, its kind (shapes or reacts), the event methods a shaping Feature is called from and what it must do there, the business events a reacting Feature handles, and the test phrases that prove its promises. It also defines the base class's events and the rule that every write goes through an entity class.

The AI writes the realization for the application's stack, against that contract, once per application: the base class, the generic repository, the Feature functions, and the generated entity classes. Writing code to a precise contract with its tests is what an AI does well; inconsistent wiring is what it does badly, and the pattern removes the wiring from its hands. Later, a stack may ship reference realizations harvested from an application where they are proven (for example from ServiceProvider into `method/stacks/<stack>/`), as a library, not as part of the Method.

### 9.6 What `mde verify` checks

- Every Feature applied to an entity, by the requirements or the design, is called in that entity's class (by its marker), and no Feature is called that the Specs do not apply to it.
- Each applied Feature has exactly one realization (its Feature functions), used by every entity that applies it.
- Nothing writes to the database except through a repository on the entity-class path (an entity class, or a Feature function it calls); routes, services, and jobs never call repositories.
- The base class contains no Feature-specific code.
- Each applied Feature's promises are proven by passing scenarios tagged with them.

ServiceProvider today realizes the first kind of Feature through one generic engine, with each term called by hand from fixed places in `engine/operations.ts`. Its migration replaces those calls with generated entity classes and event methods; the Feature functions in `engine/terms/` stay as they are.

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
- The entity-class generator, and the `mde verify` checks of section 9.6: each entity class calls exactly the Features its entity applies, and nothing writes to the database except through an entity class.

### Application specifications (ServiceProvider)
- Requirements: Aspect declarations become *Features*.
- `specs/design/catalog.json` becomes the selection and realization catalog; capability designs use canonical ids.
- Tests: `@term:` tags become `@feature:<id>/<promise>`.
- The engine moves to the section 9 pattern: a base `Entity` class with event methods, a generic repository, and generated entity classes calling the Feature functions, in place of the term calls written into `engine/operations.ts`. The Feature functions in `engine/terms/` stay; folders are not renamed for the terminology.

## 13. Proposed Migration Plan

**Phase 1 — Concept:** approve the unified Feature, `level`, scope, naming, aliases, and the section 6 mapping; update the Meta-model and its documentation.

**Phase 2 — Catalog:** write the Features for objects into `method/features/` (meanings, parameters, realizations, promises), from today's Aspect and Design Term definitions, losing no meaning; add the front matter to the rules for the work.

**Phase 3 — Tools:** compiler, `mde verify` (the Features check, promises proven), Workbench views, and `mde update-app` migration.

**Phase 4 — ServiceProvider:** migrate requirements, catalog, capability designs, and test tags; generate its entity classes and move the engine to the section 9 pattern; run the full suite; the evidence shows promises proven per applied Feature.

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
8. Every operation runs through its entity's class, which calls exactly the Features its entity applies; nothing writes to the database another way.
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
8. **One way in.** Every operation runs through its entity's class; the Features it applies are visible, in order, in one file.
9. **Avoid unnecessary abstractions.** Add fields and categories only when needed.

## 16. Conclusion

ServiceProvider's design catalog shows that structured design knowledge can drive consistent behavior and verification; the Aspect catalog shows that business needs on objects can be declared and checked; the Features show how rules for the work reach every output. Unifying them makes that knowledge one vocabulary, from the need to the evidence.

> A Feature is a reusable unit of engineering knowledge. Targets, requirements, and designs apply it; designs realize it; tests prove its promises; evidence shows them.

**Recommendation:** approve the unified Feature model, the mapping of section 6, and the naming convention before changing implementation code. This paper is a proposal, not authorization to perform the migration.
