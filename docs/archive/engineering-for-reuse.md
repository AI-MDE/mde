> **Archived.** A proposal from before Method 0.3.92: the design's `implementedBy`, guard rules, and the Test Vocabulary it describes are retired. The rule it led to lives in the Method's [engineering for reuse](../../method/features/server/engineering-for-reuse.md) Feature.

# Engineering for reuse

Status: proposal, being implemented · Method 0.3.62 · tools 0.3.97 · 2026-10-06

> **Since Method 0.3.82, the design catalog's terms are Features.** What this page calls a *term* is now an [optional Feature](../../method/metamodel/shared/feature.md) applied by id (`optimistic-concurrency` where it says `concurrency.version`, `status-history` for `history.status`), recorded in the catalog's `features` with its realization and `implementedBy`, and proven by scenarios tagged `@feature:<id>/<promise>` on each object that applies it. The operation verbs (`guard`, `sets`, `delegates`…) and model properties (`unique`, `index`, `label`) are the Method's design vocabulary. The old `terms` form and `@term:` tags are retired (0.3.84); `mde migrate-features` converts an application.

## Summary

The AI writes the application's code, with no templates and no generator. What keeps that code small, consistent, and cheap is engineering discipline that the Method states and `mde verify` checks:

- **The model is declared once.** Each entity's attributes, types, relationships, states, and storage names live in one place in the application, derived from the specs. Everything else — validation, queries, DTOs, API types — uses it and never restates it.
- **Every Feature is implemented once.** The Design Catalog names each Feature the application uses (versioning, status history, aggregate transactions, scoping) and records the component that implements it. The first entity that needs a Feature gets its implementation; every later one reuses it.
- **A generic engine carries the common path.** Listing, reading, creating, patching, deleting, transitions, paging, scope, errors, and authorization are written once, driven by the model and the terms. Per-entity code exists only for business rules, decisions, and justified overrides.
- **Tests are readable data.** Scenarios and seed data are Gherkin with tables, in a small step vocabulary defined once and implemented once.
- **JSON is for tools; people read the Workbench.** Every design file is exact, checkable JSON; the Workbench renders each type readably, verifies it inline, and makes it reviewable.

The aim is less code generated, and above all less code carried and supported: the application's code grows with what is genuinely specific to the business, not with the number of entities.

## Where we are

- **Requirements hold business meaning only.** Entities, use cases (each more than one operation), workflows, roles. Authorization is derived from the use cases (`specs/design/authorization.json`).
- **Pages are not designed.** They are built from the requirements by the UI conventions; the running pages are the design.
- **Design is stated in Features.** `specs/design/catalog.json` records each Feature the application uses once, with its realization (its meaning is the Method's); each capability's `design.json` applies Features and the design vocabulary to its entities and operations; storage follows a naming convention plus overrides. `mde verify` checks the design against the catalog.

On serviceProvider, 19 entity design files and a shared-semantics document (about 40 KB of prose) became a 33-term catalog and four `design.json` files (8 KB together).

## Why not templates, and why not plain hand-coding

**Templates** cut the cost of writing per-entity code, but they keep that code: 19 entities still mean 19 repositories, services, and controllers to carry, and the templates themselves become a product to maintain.

**Unguided AI hand-coding** has no such overhead, but each generation re-decides the same things a little differently and copies a working pattern into the next file. serviceProvider's hand-written backend shows both: SQL written per method, transaction and error handling re-implemented per service, and a table name (`equipment`) that disagreed with the spec (`equipments`) without anything noticing.

**Engineering for reuse** keeps the AI and drops the repetition: the model and the mechanisms exist once, so there is little per-entity code to generate, review, or support.

## The application's shape (NestJS)

### 1. The model, once

One typed definition per entity, derived from its spec and its capability design: attributes and types, relationships, states and transitions, storage names (from the catalog's naming convention and the design's overrides). It is declarative data, not a class hierarchy. DTOs, validation, query column lists, and API types are derived from it; a second declaration of an entity's fields anywhere is a defect.

### 2. Terms, implemented once

Each Feature in the catalog gets an `implementedBy` beside its `realization`: the component that implements it.

```json
"concurrency.version": {
  "appliesTo": "entity",
  "means": "An integer version token: every command carries the version it read; the write compares and increments it; a stale version is a conflict.",
  "realization": "UPDATE … WHERE id = $1 AND version = $2; zero rows → 409 CONCURRENCY_CONFLICT.",
  "implementedBy": "app/backend/src/terms/versioned.ts",
  "adds": ["version"]
}
```

For serviceProvider's catalog that is about 20 small modules — `AggregateTransaction`, `versioned`, `StatusHistoryWriter`, `JournalWriter`, `Guards`, `PagedQuery`, `OperationGuard`, `ErrorFilter`, `ScopePredicate`, and one each for primary-one, hierarchy, ordering, immutable records, and polymorphic references — each with its own tests.

### 3. The engine

A NestJS module that runs any entity from its model: generic repository and service paths, routes by convention guarded by the operation's authorization, transitions with `state.compare`, and the terms an entity's design applies, as behaviors plugged into the path. It is the production counterpart of the MDE runtime, which already runs entities from their specs, so the prototype and the application share one design.

The engine stays thin: Nest provides routing, guards, and injection; a query builder (Kysely, typed from the model) provides SQL; Postgres provides constraints. Only the mapping from MDE's model onto them is MDE's own.

### 4. What remains per entity

- **Guard rules.** A guard is named by its rule (`each technician holds every required skill`); its body is a small function, written once, with its test.
- **Decisions** (an approve-or-reject operation) and **overrides** — a hand-tuned query, an unusual flow — through clean per-operation hooks, so the special case is written normally and everything else stays generic.

## The Design Catalog's value without code generation

The catalog stops being generator input and becomes the contract and the memory between the design, the AI, and the code:

1. **Decisions made once, remembered across sessions.** Every AI session starts from zero; the catalog is where "this is how concurrency works here" lives.
2. **The reuse map.** `implementedBy` tells the AI what already exists and where, so it imports instead of re-writing — the mechanism behind "no repetition".
3. **Cheap, precise context.** A capability's `design.json` (about 3 KB) and the catalog (about 15 KB, cached) instead of the codebase or prose.
4. **Review before code exists.** A design is judged in a minute at the term level, before 400 lines are written.
5. **Code checkable against the design.** Declared terms make concrete checks possible: does the service use `versioned`; does every guard have its rule; is there a second implementation of a term.
6. **Change impact.** A term's usage shows every entity a change affects; the change is one component.
7. **One design, several realizations.** The runtime and the NestJS application realize the same terms.
8. **The application's technical summary**, accurate because the checks keep it so.

It stays worth its cost when the AI owns it (adds a term when it introduces a mechanism, records `implementedBy`), `mde verify` keeps it honest, and it stays small — about 30 terms for serviceProvider.

## Testing

Tests are the part users and developers read, so they are data in business language.

- **Scenarios and seed data are Gherkin with tables.** The AI writes `.feature` files; records are referenced by their display labels ("Apex Cranes", "LT-1001"), never ids; the seed is the same tables, in shared backgrounds, not hand-written JSON.
- **A standardized step vocabulary.** A short list of generic phrases, each implemented once and driven by the model, serves every entity:

  | Step | Does |
  |---|---|
  | `Given these <Entity> exist:` (table) | creates records, resolving references by label |
  | `When <role> "<who>" <operation>s <Entity> "<label>" [with:]` | runs the operation through the API as that principal |
  | `Then <Entity> "<label>" is "<state>"` / `has:` (table) | reads back and compares |
  | `Then it is rejected with "<code>"` | checks the standard error |
  | `Then <role> "<who>" cannot <operation> <Entity> "<label>"` | authorization |
  | `And its status history shows "<a → b → c>"` | the history term |

  A new phrase is added only when none can say it. There are no per-entity step definitions.
- **Tags carry traceability:** `@<use-case>`, `@<entity>.<operation>`, and `@rule:<name>` for each guard's rejection scenario, named as the design names the guard.
- **Coverage is visible**, in the Evidence: every use case, operation, guard rule, and role's allowed and denied operations against the scenarios that prove them, gaps named.

## The Workbench reads the JSON

Every MDE JSON file declares a `type`; the Workbench keeps a reader per type, and each reader makes its file:

- **Readable** — a page in business and technical language: the catalog's terms with meanings and usage; a capability design's entities with term chips (meaning on hover); the authorization matrix with each grant linked to the use case that grants it; the test vocabulary with the scenarios that use each phrase; a generic tree/table view for any other type.
- **Verifiable** — the same checks as `mde verify`, run when the page is shown, marked on the item they concern.
- **Reviewable** — part of reviews like any spec: a takeaway, findings on an item (`ServiceRequest.assign` · `guard`), changes listed by item rather than by JSON line, and the same rendering in the review PDF.

## Verification

| `mde verify` row | Checks |
|---|---|
| Design (exists) | every applied Feature is in the catalog (or a word of the design vocabulary), applies to what it is applied to, takes only its options; entities, operations, delegations exist |
| Reuse (new) | every Feature a built capability applies has an `implementedBy` that exists; no Feature has a second implementation; no entity's fields are declared outside the model; duplication below a threshold (a copy-paste detector over the backend); lines of code per entity as an evidence metric |
| Tests (extends UI) | every use case, operation, guard rule, and role permission has a scenario; every step used is a vocabulary phrase; no duplicate step definitions |
| Schema (exists) | storage from the design against the real database |

## Plan

1. **Method.** `implementedBy` on the Design Catalog; reuse rules in the server, persistence, and application-design Targets; a Test Vocabulary concept and testing rules (Gherkin with tables, labels not ids, seed as tables, tags, no per-entity steps).
2. **Checks.** The Reuse check; the Tests check (rule tags, vocabulary conformance, role coverage).
3. **Workbench readers.** A reader registry by `type`, inline verification, the authorization reader, and the `.feature` reader with last results; item-level changes in reviews.
4. **serviceProvider.** The model module and engine, the term components its catalog names, and Service Request Management built on them; the step vocabulary and Perform Service Work as the first feature; the seed as tables. Measure code per entity and duplication against the hand-written Customer & Equipment Management.
5. **The runtime** realizes the same terms, so prototype and application share one design.
