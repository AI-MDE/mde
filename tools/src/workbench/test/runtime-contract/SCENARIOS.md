# Runtime contract scenarios

What the runtime must do, stated at its HTTP interface: the contract the Workbench's Entity Data window, generated prototype pages, and the Method's Prototype step 4 rely on. The rewrite of the runtime's execution (the operation engine, the storage, the HTTP layer) is done when every scenario here passes against the JSON store (in memory, persisted to `app/api/data.json`). An SQL store (PostgreSQL or SQLite) comes later, behind the same storage interface, and then runs the same scenarios.

- **C** (contract): behavior callers rely on; it held before the rewrite and holds after it.
- **B** (bug): a defect the code review found and the rewrite fixed; its test keeps it fixed.

The test model: a `Customer` (name, tier enum, active boolean, credit number), an `Equipment` that references its Customer (required) and displays as its serial, a `ServiceRequest` with states Draft → Submitted → Accepted (operations `submit`, `accept`), a rule that an Accepted request needs a technician, and an Authorization table (`Dispatcher`, `Manager`). Records use readable ids (`cust-1`).

## Model and metadata

- C1 `GET /model` lists every entity with its attributes, key, operations, relationships, description.
- C2 `GET /use-cases` lists the use cases; `GET /capabilities` the capabilities and their ABEs.
- C3 Entities read from ABE folders and from `requirements/entities/` both appear; a relationship across ABEs is a reference.

## What the application says of itself: `/meta`

The runtime schemas (`@omnibuilder/runtime/schemas/`; mde `specs/design/framework/runtime-schemas.md`). C1 and C2 stay: they
are the runtime's compiled view, which their callers (the Workbench, the pages) rely on.

- M1 `GET /meta` lists the parts `data-model`, `use-cases`, `access-control` and `ui`, each with its runtime schema's
  id and its URLs.
- M2 `GET /meta/data-model` and `GET /meta/use-cases` are the capability designs (`{ designs: [{ capability, … }] }`),
  each valid against the capability design schema, which `/meta/data-model/schema` serves.
- M3 `GET /meta/access-control` is `specs/design/authorization.json`, valid against `access-control.schema.json`. An
  invalid one stops the start, every problem listed.
- M4 `GET /meta/ui` is the UI definition (`specs/design/ui.json`, with a capability design's dashboards merged in),
  valid against `ui.schema.json`; `/meta/ui/catalog` is the page catalog. An invalid one stops the start.
- M5 A path under `/meta` that is no part is `404`; a caller who must log in and has not is `401`.
- M6 `GET /meta/api` is the application's API as OpenAPI 3.1, generated from the model: every route the runtime
  serves for it, each operation with its id, rules (`x-mde-rules`) and roles (`x-mde-roles`).
- M7 `GET /meta/workflow` is every process of the capability designs (`processes`), each with its BPMN 2.0, for OWF to
  run. A process whose file is missing, or is not BPMN 2.0, stops the start.

## Reading

- C4 `GET /api/<Entity>` lists records, each with `_labels` naming its references by their display label.
- C5 `GET /api/<Entity>/<id>` returns one record with `_labels`; an unknown id is `404 { error }`.
- C6 `GET /api/<Entity>?<attribute>=<value>` filters by a declared attribute; any other parameter (`folder`) is ignored.
- B1 A list filter matches a number or boolean attribute (`?credit=500`, `?active=true`).
- C7 An unknown entity is `404 { error }` on every route.
- C8 `GET /history/<Entity>/<id>` returns the record's changes (create, update, transition), oldest first, when the entity keeps history.

## Creating

- C9 `POST /api/<Entity>` creates a record and returns it, `201`; a generated key is filled in when absent.
- C10 A missing required attribute is refused, `400 { error }` naming it; nothing is stored.
- C11 A reference to a record that does not exist is refused, `400`; nothing is stored.
- B2 Creating with the id of an existing record is refused, `409`; the existing record is unchanged.
- C12 An attribute's declared default is applied when the value is absent.

## Updating

- C13 `PATCH /api/<Entity>/<id>` changes the given attributes and returns the record, `200`; an unknown id is `404`.
- C14 An unknown attribute, or a read-only one, is refused, `400`.
- B3 A refused update leaves the record exactly as it was (no attribute of the patch applied, in memory or stored).
- B4 Clearing a required attribute (`null` or `""`) is refused, `400`.

## Deleting

- C15 `DELETE /api/<Entity>/<id>` removes it, `204`; an unknown id is `404`.
- B5 Deleting a record others still reference is refused, `409`, naming what references it (unless the relationship's Cascade says otherwise: not yet applied by the runtime, see Not in scope).

## Operations and transitions

- C16 `POST /api/<Entity>/<operation>` with `{ id }` runs a transition: the state changes, `200`.
- C17 A transition from a state it does not start from is refused, `400`; the state is unchanged.
- C18 A rule (precondition or constraint) that fails refuses the operation, `400` with the rule's message.
- B6 A transition refused by a constraint leaves the state unchanged.
- C19 An unknown operation is refused, `400`.

## The second API

- B7 An id with characters that need encoding (`a b`, `x/y`) works.

## Use cases

- C21 `POST /use-cases/<name>/run` runs a use case's steps in order and returns each step's result.
- C22 A Markdown use case (a walkthrough, no steps) is refused, `400`.
- B8 A use case whose second step fails leaves the first step's change undone.

## Authorization

- C23 With a role (`x-role`), an operation the Authorization table allows succeeds; one it denies is `403 { error }` naming the role and operation.
- C24 An entity with no Authorization table allows every role.
- C25 `x-mde-bypass-authorization: 1` skips the checks.
- B9 Roles match the table whatever their case (`dispatcher` and `Dispatcher`).

## Labels

- C26 A display made of two attributes (first and last name) is both, joined by a space.
- B10 A display that refers back to itself through references (a cycle) gives a label, not a crash.

## Errors and limits

- B11 An internal failure (the store throws something that is not a refusal) is `500` with a generic message; the details go to the log, not the response.
- B12 A request body over the limit (1 MB) is refused, `413`; a body that is not JSON is `400`.

## Persistence

- C27 With JSON persistence, every change is written to the data file, and a restart reads it back.
- C28 The seed loads on first start (no data file), references and enum casing included; a record the model refuses is skipped with a warning, not fatal.
- Later: an SQL store (PostgreSQL or SQLite) behind the same storage interface passes the same scenarios, with readable ids (`text` keys and references; `uuid` values still accepted).

## Security

- B13 The runtime does not serve files: `/files/...` and `/artifact-detail` are not runtime routes (the Workbench owns file access); a project's `.env` is never readable through the runtime.

## Not in scope

- Applying a relationship's Cascade (`delete: cascade`): recorded in the model, not applied by the runtime; B5 refuses instead.
- Entity Classes (custom operation methods in application code): the loader is moved out with the rest of model loading; their lookup path is fixed there.
