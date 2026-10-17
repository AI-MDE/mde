# The MDE runtime

The runtime runs an application from its model, with no generated code: it loads the application's design (the requirements, for an application not yet designed), and serves its records over HTTP. A prototype is usable as soon as its sample data exists; the Workbench's Entity Data window and an application's generated pages are its clients.

## Layers

```text
HTTP          src/http/routes.ts       requests in, the engine's results or refusals out
  │
Engine        src/engine/              every read and change: checks, rules, authorization, transactions
  │   │
  │   Store   src/store/json-store.ts  records and history, persisted to app/data/data.json
  │
Meta          src/meta/                reads and loads the application's model: the design, or the requirements before there is one
```

Each layer depends only on those below it. The meta component depends on nothing above it: it can read an application without starting anything.

Code outside the runtime imports only its boundary files: `meta.ts` (the meta component), `engine.ts`, `store.ts`, `api.ts`. Its internal layout under `src/` can change without its callers knowing.

## The meta component (`src/meta/`)

**`loadApplication(specsDir)`** (`load.ts`) is its entry point, and the only one a client needs: an application with a design is loaded from its design (`loadModel`); one not yet designed is read from its requirements by the older readers (`requirements/`). It also says which (`source`). An invalid design is not passed over for the requirements: it does not load.

**`loadModel(specsDir)`** (`model.ts`) loads the design: it reads the application's model from its design alone (`specs/design/capabilities/*/design.json`, the [Capability Designs](../../../method/metamodel/design/capability-design.md), and `specs/design/authorization.json`), never a requirement. The design carries the meaning compiled from the requirements, so the model has everything a client shows and the engine enforces:
- entities with their titles, descriptions, attributes (business type, enum values, required, default), references by relationship name, label, states and transitions, operations, and rules (`precondition` and `constraint` evaluated by the engine; `code` kept for clients, carried out by the application's code);
- use cases (title, goal, steps, actors, operations), pages (with a dashboard's measures), rules by id, and roles with their titles (the Authorization's `roles`);
- the Authorization's grants applied.

Each design is validated against the Method's schema (the application's own Method copy, else the one the tools ship) with the validator the checks use (`json-schema.js`), and checked for references to what is not designed (an enforced rule, a referenced entity) and for anything designed twice. An invalid design does not load: `ModelError` lists every problem with its file. Where the model lives is this module's to know: moving it, or one day linking it to the requirements instead of carrying their meaning, changes `model.ts` only.

**Entity Classes** ([Entity Class](../../../method/metamodel/design/entity-class.md)) are loaded with the model by `loadApplication`: `app/classes/<Entity>.ts` (or `.js`), each exporting the functions its entity's `code` rules name as their `method`. A rule naming a function that is not there does not load.

**Features.** An entity's Features are the catalog's entity defaults and its design's, by their canonical id (aliases resolved through the Method's Feature catalog), on `entity.features`; the application's are the catalog's application defaults. `realization` says, for each entity and for the application, which of them the runtime realizes and which it does not. The runtime's realizations are in `src/features/`: audit trail, optimistic concurrency, soft delete, immutable record, and the design word `unique`. The engine itself realizes the state machine, aggregate transactions, role-based access, standard errors, partial update, restricted delete and last-write-wins, and the storage Features have nothing to do on a JSON store.

Besides the loader, the component holds what the model is evaluated with: the rule conditions (`conditions.ts`), the Authorization reader (`authorization-file.ts`), the relationships references imply (`relationships.ts`), and what enabled Features contribute (`features.ts`); and the application's other knowledge (`knowledge.ts`: architecture, role specs, the optional Feature catalog).

The requirement readers (`requirements/`) are the older way, kept for applications not yet designed and for the Workbench's capability pages, until every application has a design. They read an application's Specs into the model: entities (Markdown, as the Method writes them, or JSON; from ABE folders under each capability and from the legacy `requirements/entities/`), their Relationships tables, use cases, capabilities and their ABEs, roles, the architecture, the optional Feature catalog (`method/optional-features/catalog.json`), and the rule conditions (`conditions.ts`). Where they are is the loader's to know (`application.ts`: `specFolders` finds the folders, `loadEntitiesFrom` and `loadUseCasesFrom` load them as one model), so a client passes the application's requirements folder, not a list of folders; a folder not there yet is skipped, and an application with no entities loads an empty model. Entity names resolve across folders, so a relationship may cross between ABEs. Aspects contribute model elements at load time (`src/features/`: audit adds its `createdAt`, `createdBy`, … attributes).

## The engine (`src/engine/`)

Every read and change to an application's records goes through `createEngine({ entities, useCases, store })`:

- **A change is worked out on a copy**, checked, and only then stored: required values (on create, and when an update clears one), references to records that exist, the key not already in use, the entity's constraints, an operation's preconditions, and the caller's authorization. A refusal leaves nothing changed.
- **Transactions.** Each change runs in the store's transaction. A use case's steps run in one transaction: a failing step undoes the steps before it. A nested transaction is a savepoint.
- **Refusals carry their HTTP status and code** (`errors.ts`, the standard-errors Feature): 400 `invalid-input`, 403 `forbidden`, 404 `not-found`, 409 `conflict` (an id in use, a record still referenced, a stale version) or `duplicate`, 422 `business-rule`. A broken rule is refused with the refusal its operation's design gives it, naming the rule (`rule`). The HTTP body is `{ code, message, rule, error, violations }`. Anything else thrown is a fault, which the HTTP layer answers with 500.
- **Rules**, by kind:
  - a `precondition` must hold for the operations that enforce it;
  - a `constraint` and a `unique` rule hold on every change;
  - a `code` rule with a `method` is decided by its Entity Class function, for the operations that enforce it, including another entity's (the function is told which).

  Conditions include comparisons with a value or another attribute (`less`, `atMost`, `greater`, `atLeast`).
- **Features** take part in each change: their hooks may be async, read the store, and refuse. A Feature may keep a deleted record instead (soft delete), and hide records from lists.
- **Authorization** (`authorization.ts`) is the entity's Authorization table, operation by role, roles matched whatever their case. The Workbench's development bypass skips it.
- **Labels** name a record by its display attribute(s), following a referenced display a bounded number of steps, so a display cycle still ends in a label.
- **The seed** (`seed.js`) loads through the engine, as the system, each record checked like any other create; a record the model refuses is skipped with a warning.

Not applied: a relationship's Cascade (recorded in the model; deleting a record still referenced is refused instead).

## The store (`src/store/`)

Storage only: records and their history, in memory, persisted to one JSON file after each committed transaction (written to a temporary file and renamed into place). Records go in and come out as copies. Its interface (`Store`) is what the engine uses; an SQL store (PostgreSQL or SQLite) is to come, behind the same interface.

## The HTTP API (`src/http/routes.ts`)

```text
GET    /model, /use-cases, /capabilities         the model
GET    /api/<Entity>[?attr=value]                records, each with _labels for its references
GET    /api/<Entity>/<id>                        one record, with _labels
POST   /api/<Entity>                             create (201)
PATCH  /api/<Entity>/<id>                        update
DELETE /api/<Entity>/<id>                        delete (204)
/api/<Entity>[/<id>]                             the same, without _labels
POST   /api/<Entity>/<operation>  { id, ... }    run an operation
GET    /history/<Entity>/<id>                    a record's changes
POST   /use-cases/<name>/run                     run a use case, as one transaction
```

The caller is named by `x-actor` and `x-role`; `x-mde-bypass-authorization: 1` is the Workbench's development bypass (a cross-origin page cannot send it). Request bodies are limited to 1 MB (413). The runtime serves no files.

## Tests

- `test/contract/`: the HTTP contract (`SCENARIOS.md`): what callers rely on, and the defects the rewrite fixed.
- `test/*.test.js`: the model loader (entity Markdown, Relationships tables, use cases, capabilities, missing folders), authorization, the seed, the JSON store.
