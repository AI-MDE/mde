# The MDE runtime

The runtime runs an application from its Specs, with no generated code: it reads the entity and use-case specs as the Method writes them, and serves their records over HTTP. A prototype is usable as soon as its sample data exists; the Workbench's Entity Data window and an application's generated pages are its clients.

## Layers

```text
HTTP          src/http/routes.ts       requests in, the engine's results or refusals out
  │
Engine        src/engine/              every read and change: checks, rules, authorization, transactions
  │   │
  │   Store   src/store/json-store.ts  records and history, persisted to app/data/data.json
  │
Model         src/meta-model/          reads the Specs into the model the engine runs
```

Each layer depends only on those below it. The model loader depends on nothing above it: it can read an application without starting anything.

Code outside the runtime imports only its boundary files: `meta-model.ts` (the model loader), `engine.ts`, `store.ts`, `api.ts`. Its internal layout under `src/` can change without its callers knowing.

## The model loader (`src/meta-model/`)

Reads an application's Specs into the model: entities (Markdown, as the Method writes them, or JSON; from ABE folders under each capability and from the legacy `requirements/entities/`), their Relationships tables, use cases, capabilities and their ABEs, roles, the architecture, the optional Feature catalog (`method/optional-features/catalog.json`), and the rule conditions (`conditions.ts`). Where they are is the loader's to know (`application.ts`: `specFolders` finds the folders, `loadEntitiesFrom` and `loadUseCasesFrom` load them as one model), so a client passes the application's requirements folder, not a list of folders; a folder not there yet is skipped, and an application with no entities loads an empty model. Entity names resolve across folders, so a relationship may cross between ABEs. Aspects contribute model elements at load time (`src/features/`: audit adds its `createdAt`, `createdBy`, … attributes).

## The engine (`src/engine/`)

Every read and change to an application's records goes through `createEngine({ entities, useCases, store })`:

- **A change is worked out on a copy**, checked, and only then stored: required values (on create, and when an update clears one), references to records that exist, the key not already in use, the entity's constraints, an operation's preconditions, and the caller's authorization. A refusal leaves nothing changed.
- **Transactions.** Each change runs in the store's transaction. A use case's steps run in one transaction: a failing step undoes the steps before it. A nested transaction is a savepoint.
- **Refusals carry their HTTP status** (`errors.ts`): 400 invalid, 403 forbidden, 404 not found, 409 conflict (an id in use, a record still referenced). Anything else thrown is a fault, which the HTTP layer answers with 500.
- **Authorization** (`authorization.ts`) is the entity's Authorization table, operation by role, roles matched whatever their case. The Workbench's development bypass skips it.
- **Labels** name a record by its display attribute(s), following a referenced display a bounded number of steps, so a display cycle still ends in a label.
- **The seed** (`seed.js`) loads through the engine, as the system, each record checked like any other create; a record the model refuses is skipped with a warning.

Not applied: a relationship's Cascade (recorded in the model; deleting a record still referenced is refused instead).

## The store (`src/store/`)

Storage only: records and their history, in memory, persisted to one JSON file after each committed transaction (written to a temporary file and renamed into place). Records go in and come out as copies. Its interface (`Store`) is what the engine uses; an SQL store (PostgreSQL or SQLite) is to come, behind the same interface.

## The HTTP API (`src/http/routes.ts`)

```text
GET    /model, /use-cases, /capabilities         the model
GET    /data/<Entity>[?attr=value]               records, each with _labels for its references
GET    /data/<Entity>/<id>                       one record, with _labels
POST   /data/<Entity>                            create (201)
PATCH  /data/<Entity>/<id>                       update
DELETE /data/<Entity>/<id>                       delete (204)
/api/<Entity>[/<id>]                             the same, without _labels
POST   /api/<Entity>/<operation>  { id, ... }    run an operation
GET    /history/<Entity>/<id>                    a record's changes
POST   /use-cases/<name>/run                     run a use case, as one transaction
```

The caller is named by `x-actor` and `x-role`; `x-mde-bypass-authorization: 1` is the Workbench's development bypass (a cross-origin page cannot send it). Request bodies are limited to 1 MB (413). The runtime serves no files.

## Tests

- `test/contract/`: the HTTP contract (`SCENARIOS.md`): what callers rely on, and the defects the rewrite fixed.
- `test/*.test.js`: the model loader (entity Markdown, Relationships tables, use cases, capabilities, missing folders), authorization, the seed, the JSON store.
