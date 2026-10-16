# MDE Process Management Capability

**Architecture decision and implementation plan**  
**Date:** 16 October 2026  
**Status:** Proposed architecture — review before implementation

## 1. Executive decision

Process Management is an **optional, shared MDE application capability**. It encapsulates an embedded **BPMN Server** engine. No application module calls the engine directly. Application clients and business capabilities invoke the **Process Management API**; the Process Management capability translates those calls into BPMN Server engine operations.

When BPMN Server needs business data or must perform a business operation, it **calls an application API**. It must not invoke application business services through direct Node.js callbacks, imported business modules, or mutable engine context. An implementation adapter *inside the Process Management boundary* may implement BPMN Server's required interfaces and perform outbound HTTP API calls. This adapter is infrastructure, not a backdoor to business code.

The **application owns process definitions and execution persistence**, in its own database. BPMN Server uses configured datastore/definition adapters. Process definitions are authored as native **BPMN XML** in the canonical application model and deployed into the application database; there is no second independent process specification. Git versions authored model files; runtime instance state is database-managed. Running instances must remain pinned to a deployed definition version.

**Interpretation:** “BPMN Server stores no information” means *no independently owned durable store*. It still requires state, locks, timer metadata, and access to persistence through adapters; it can keep transient execution state in memory.

## 2. Boundaries and allowed call paths

```text
UI / integrations / business capabilities
                 |
                 v
           Application API
                 |
                 v
      Process Management Capability
      - stable public contracts
      - authorization / validation
      - mapping and correlation
      - BPMN engine adapter
                 |
                 v
          Embedded BPMN Server
                 |
         (outbound API client)
                 v
           Application API
                 |
       Business capabilities

BPMN Server -> datastore/definition adapters -> application DB
Business capabilities -----------------------> application DB
```

**Allowed:** Application API → Process Capability → engine; engine → application API for business reads/commands/events; engine → designated persistence adapters → app database for workflow-owned state. **Forbidden:** any other component → engine internals; engine → direct business service import/callback; business code → direct mutation of workflow tables; engine → direct writes to domain tables.

**API means contract plus a controlled transport.** For the first implementation, use actual HTTP/JSON over a loopback/internal URL for engine-originated business operations; this enforces the chosen boundary even in one Node.js process. Authentication, authorization, idempotency, tracing, timeout, retry, and circuit-breaker policies still apply. Engine-internal notifications are not a license for direct business callbacks.

## 3. Canonical model mappings

| BPMN element | MDE element | Mapping |
|---|---|---|
| Service Task | Business operation / API operation | Invoke published operation through outbound API adapter |
| User Task | Runtime Activity/Item | BPMN engine creates and manages one persisted task instance in application database; no duplicate `UserActivity` runtime store |
| Catch / throw Event | Business event | Subscribe/correlate or publish through application event contracts; distinguish message correlation from broadcast signals |
| Data Object / process variables | Typed business-entity reference | Process context carries entity type + ID; resolve business data via application read API |
| Process definition | Native BPMN XML within MDE model | One canonical source; deploy immutable revisions |
| Process instance | Runtime workflow instance | Persist through application-owned workflow store |

**Read and write rule:** Conditions may read permitted business data; writes use defined API operations with all normal validation and authorization. Process variables can hold a snapshot or reference; the model must state which, with explicit consistency semantics.

## 4. Proposed Process Management API (MDE-owned, not BPMN Server's API)

Base path: `/api/process-management/v1` (illustrative canonical contract). Every mutating request accepts `Idempotency-Key` and a caller identity; responses include `correlationId`. Standard errors: `400` bad input, `401/403` auth, `404` missing, `409` invalid transition/duplicate conflict, `422` model or rule violation, `503` temporarily unavailable.

| Method + path | Contract / behavior | BPMN Server mapping |
|---|---|---|
| `POST /process-instances` | Start `{processKey, definitionVersion?, businessRefs?, input?}` → `{instanceId,status,version}` | `api.engine.start(modelName,data,user,options?)` |
| `GET /process-instances/{id}` | Fetch status, version, business references, active items | `api.engine.get` / data query |
| `GET /process-instances` | Filter by process, status, business object, dates | `api.data.findInstances` |
| `POST /process-instances/{id}/cancel` | Cancel instance (authorized, audited) | **Gap: verify cancellation engine API**; do not implement as `deleteInstances` |
| `GET /tasks` | Task inbox with assignee/group/status/process/business-object filters | `api.data.findItems` |
| `GET /tasks/{taskId}` | Task payload, assignee, candidate groups, permitted actions | data query |
| `POST /tasks/{taskId}/complete` | `{input, outcome?}`; perform engine transition, return updated instance | `api.engine.invoke(itemQuery,data,user,options?)` |
| `POST /tasks/{taskId}/assign` | `{assignee?,candidateUsers?,candidateGroups?}` | `api.engine.assign(query,data,assignment,user,options?)` |
| `POST /messages` | `{messageKey,correlation,businessRefs?,payload?}` → matched instances | `api.engine.throwMessage(messageId,data,messageMatchingKey,user?,options?)` |
| `POST /signals` | `{signalKey,payload,scope?}` | `api.engine.throwSignal(...)`; confirm broadcast semantics |
| `GET /process-definitions` | List deployed models and versions | `api.model` / definitions listing |
| `GET /process-definitions/{key}/versions/{version}` | Read deployed immutable BPMN XML and metadata | model store adapter |
| `POST /process-definitions/deploy` | Privileged release-only action; validate, version, persist | definitions `save`/`load` adapter, model validation |
| `GET /process-instances/{id}/history` | Timeline of state changes, events, task transitions | Workflow persistence / audit projection |

**Deferred:** restart at checkpoint, timer administration, process migrations, compensation administration, bulk operations. These must be designed against real engine semantics, not invented engine method names.

### Example calls

```http
POST /api/process-management/v1/process-instances
Idempotency-Key: req-884
Content-Type: application/json

{"processKey":"PurchaseOrderApproval","businessRefs":{"purchaseOrder":{"entity":"PurchaseOrder","id":"PO-567"}},"input":{"requestedBy":"EMP-89"}}
```

```http
POST /api/process-management/v1/tasks/T-123/complete
Idempotency-Key: task-T-123-action-1
Content-Type: application/json

{"input":{"decision":"approved","comment":"Within limit"}}
```

### Internal application API used by BPMN Server

The engine adapter acts as an authenticated *machine caller*. Exact routes can reuse MDE's generated business APIs; they must **not** expose engine-specific JavaScript callback contracts. Example: `GET /api/purchase-orders/PO-567` to read, `POST /api/purchase-orders/PO-567/approve` to act. The BPMN mapping stores `{operationId, requestMapping, responseMapping}` as engine metadata referencing an existing MDE operation, not as a second implementation. For thrown workflow events, adapter uses the application's event-publish contract, e.g. `POST /api/business-events` with `{type, aggregateId, correlationId, causationId, payload}`; its authoritative transport can later evolve without changing the model.

## 5. Persistence and versions

Two adapters are needed because BPMN Server exposes **separate** runtime and model persistence contracts:

1. **Runtime datastore adapter** implementing `IDataStore`: save/load/find instances/items, archive, locking/concurrency, checkpoint handling, and query behavior.
2. **Definitions adapter** implementing `IModelsDatastore`: load/save/list BPMN XML and compiled model metadata; event index/rebuild and version resolution.

Suggested *logical* schema (not a claim about the engine's present physical schema):

- `process_definitions(process_key, version, bpmn_xml, checksum, deployed_at, status)`
- `process_instances(instance_id, process_key, definition_version, status, business_refs, data, started_at, ended_at)`
- `process_items(item_id, instance_id, element_id, status, assignee, input, output, timestamps)`
- `process_locks(instance_id, owner, lease_until, version)`
- `process_events/outbox(id, instance_id, event_type, correlation_id, payload, published_at)`
- `process_history(id, instance_id, item_id, action, timestamp, actor, payload)`

**Important:** the current BPMN Server runtime persists more than flat task rows (tokens, item state, execution logs, etc.); adapter design must preserve all required serialized fields. A relational projection for query convenience must not replace the full canonical execution representation unless tests prove compatibility. Because MDE commonly uses PostgreSQL, target an application-owned PostgreSQL adapter, but verify transactional, locking, timer, archive, restart, and crash recovery behavior. The engine's documented default is MongoDB and this migration is real engineering work.

## 6. Findings from BPMN Server documentation and source

Reviewed public docs and `bpmnServer/bpmn-server` source indexed at commit `bc96da2` (repository default-branch search result; verify branch head before implementation):

| Observed existing capability | Evidence | Implication |
|---|---|---|
| Configurable dependency factories: `definitions(server)`, `dataStore(server)`, `appDelegate(server)`, `scriptHandler(server)` | `src/interfaces/common.ts`; `src/common/DefaultConfiguration.ts` | Good extension seam for application-backed persistence and API adapter |
| `IDataStore` and `IModelsDatastore` are distinct interfaces | `src/interfaces/datastore.ts` | Must implement **both** for full application ownership |
| Service tasks currently resolve `getServicesProvider()` and invoke a JS function, or fallback to `serviceCalled()` | `src/elements/Tasks.ts` | Violates strict API-only business interaction **unless replaced/configured** with a single HTTP-backed service dispatcher; direct callback is an internal adapter hook, never direct domain code |
| JavaScript model scripts/listeners can call `appServices` or evaluate expressions | BPMN scripting documentation; `src/elements/Tasks.ts` | Stronger enforcement needed: prohibit arbitrary access to application modules and unmanaged side effects; restrict expressions to pure reads / carefully controlled context |
| `api.engine.start`, `invoke`, `assign`, `throwMessage`, `throwSignal` exist | `IAPIEngine` docs, API summary | MDE facade can map most first-class operations without rewriting engine |
| Instances, items and models are durable; MongoDB is default; locks also stored | Data docs | Single app DB requires an adapter and equivalent concurrency behavior |
| Engine events and app delegate hooks already exist | Workflow execution docs; `DefaultAppDelegate.ts` | Route outward effects through an API publisher/outbox, not application callbacks |

### Source links

- Repository: https://github.com/bpmnServer/bpmn-server
- API reference: https://bpmnserver.github.io/docs/api/interfaces/IAPIEngine/
- Service API summary: https://bpmnserver.github.io/docs/api-summary/
- Integration/configuration: https://bpmnserver.github.io/docs/customization/ and https://bpmnserver.github.io/docs/setup/
- Persistence: https://bpmnserver.github.io/docs/data/
- Service task behavior: https://bpmnserver.github.io/docs/examples/serviceTask/
- Scripting: https://bpmnserver.github.io/docs/scripting/
- Source: https://github.com/bpmnServer/bpmn-server/blob/bc96da2ca7ef2292c985a0ef0e7e6de4f5e9731d/src/interfaces/datastore.ts
- Source: https://github.com/bpmnServer/bpmn-server/blob/bc96da2ca7ef2292c985a0ef0e7e6de4f5e9731d/src/elements/Tasks.ts
- Source: https://github.com/bpmnServer/bpmn-server/blob/bc96da2ca7ef2292c985a0ef0e7e6de4f5e9731d/src/interfaces/common.ts

## 7. Required changes by codebase

### A. MDE method / meta-model

- [ ] Add optional `Process Management` capability and model catalog metadata.
- [ ] Treat `process` as a first-class model concept whose source is native `.bpmn` XML, not duplicated JSON control-flow.
- [ ] Define typed business-object references, task-to-operation mapping, and event-to-business-event mapping.
- [ ] Define architecture gates: exclusive engine ownership; outbound API-only; no direct business callback/import; no direct domain table writes.
- [ ] Implement static verification: BPMN task operation IDs exist; event contracts exist; referenced entities/fields exist; gateway expressions are permitted; no forbidden code imports.
- [ ] Add release steps: BPMN validation, immutable deployment, compatibility checks for running versions.

### B. Generated MDE application

- [ ] Add shared `ProcessManagement` module with stable API and BPMN-adapter interface.
- [ ] Add routes for process instances, tasks, messages/signals, definitions, audit/history.
- [ ] Expose task inbox and task completion from engine items (no parallel activity table).
- [ ] Build app-owned workflow persistence schema and migration.
- [ ] Add `IDataStore` / `IModelsDatastore` adapters against app persistence.
- [ ] Add engine-originated authenticated HTTP client for business operations and reads.
- [ ] Add event dispatcher/outbox, correlation, idempotency and retries.
- [ ] Add authorization for task assignment/completion and process administration.
- [ ] Include observability (trace IDs, execution history, dead-letter handling, stuck timers).

### C. BPMN Server package / fork — **investigate before changing core**

- [ ] Prototype using existing configuration factories and `AppDelegate`/`IServiceProvider` adapter; this may require **no core patch** for outbound service tasks.
- [ ] Verify whether current model scripts/listeners can bypass the API-only boundary. Consider restrictive engine mode / custom script handler / linter / model validation.
- [ ] Verify the model-store versioning contract: current `load(name)` API may need alias/version resolution when old and new instances coexist.
- [ ] Verify engine datastore's assumptions about Mongo query operators, locks, tokens, saved state and timer event indexing; adapt PostgreSQL backend or patch abstraction gaps.
- [ ] Verify cancellation behavior and add/use a safe engine command if missing (never equate deletion with cancellation).
- [ ] Validate event callbacks, message/signal correlation, failure propagation and retry semantics.
- [ ] Determine whether synchronous reentrant engine calls need a queue to prevent nested transitions.

## 8. Verification and acceptance tests

1. A service task invokes a **real internal HTTP endpoint**; application business methods cannot be imported or directly called from the engine.
2. An API `completeTask` call advances the process once, even if retried with the same idempotency key.
3. A business event correlates to the correct instance; unrelated instances are not advanced.
4. A user task appears in an application inbox from the **same** persisted engine item record.
5. Engine restart resumes a waiting process without losing task input, timers or references.
6. Two concurrent completions cannot both transition the same task; locks are released after crash/recovery.
7. Running instances continue using their original deployed process-definition version after a new deployment.
8. API authorization is enforced for engine-originated business calls and human task operations.
9. A failure between business commit and workflow event delivery is recoverable through durable outbox/retry.
10. Prohibit application-module imports or direct business-service callbacks in engine extension code; a test fails if introduced.

## 9. Implementation sequence

**Phase 1 — Interfaces and feasibility:** freeze public MDE API; build thin facade wrapping existing engine `start`/`invoke`/`assign`/`throwMessage`; test HTTP-backed service task with zero application service imports in engine.

**Phase 2 — Persistence:** implement `IDataStore` plus `IModelsDatastore` for the application's database, test locks, timers, restart and multi-worker execution.

**Phase 3 — Model integration:** add process-model references and validation; versioned deployment from Git-authored BPMN; bind business references and events.

**Phase 4 — Productization:** inbox, history, security, monitoring, failure recovery, architecture rules, integration and migration tests.

## 10. Open decisions

- **HTTP requirement:** this document assumes actual HTTP for engine-originated business operations. Confirm if transport-independent API contracts may eventually replace HTTP.
- **Database:** PostgreSQL application-owned store is the leading option, but adapter compatibility must be proven.
- **Runtime process versions:** decide how BPMN Server resolves the exact deployed model version on resume.
- **Scripts:** allow only side-effect-free gateway expressions, or support sandboxed scripts that can call a controlled API proxy?
- **Transaction model:** outbound HTTP crosses transaction boundaries even in an embedded engine. Choose explicit outbox / saga behavior rather than assuming a single DB transaction across engine → HTTP → app.
- **Cancellation:** confirm engine-level cancellation semantics before exposing a production endpoint.

**Architectural rule (proposed):** *The Process Management Capability exclusively owns the BPMN engine. Application components call the Process Management API; engine-originated business interactions use published application APIs; runtime persistence uses designated workflow adapters against the application database. No direct Node.js business callbacks or alternative durable workflow database are allowed.*
