---
type: architecture
name: mdex-application
title: MDE application contract
description: What every application built with MDE provides, whatever its architecture, so that MDE's tools, the Workbench, the audit, and the user can work with it. The architecture itself is proposed by the builder, in the stack's idiom, and confirmed by the user.
default: true
layers:
  - Proposed for each application, in the stack's idiom
---

# MDE application contract

You design the application's architecture. Propose it for this application, in the idiom of its stack (the structure a developer who knows the stack but not MDE expects), and the user confirms it before anything is built on it ([Architecture stage](../strategy/stages/architecture.md)). Whatever you choose provides the items below: MDE's tools, the Workbench, the tests and the audit depend on each, and on nothing else about the structure. Where a stack has templates for an item, use them rather than writing it again.

## The contract

### 1. Each capability's code can be found

A folder, namespace, or module per capability of the requirements, named for it, holds or leads to its code, so that a requirement can be followed into the code by a reviewer, the audit, and the Workbench. How the layers sit inside or across the capabilities is yours.

### 2. The model is typed code, and the Specs are not read at runtime

Each entity is declared once in the stack's own terms; each operation's request and response is a type; business rules are on the domain types, or named units of their own, and each Feature the application applies is implemented once ([Engineering for reuse](../features/server/engineering-for-reuse.md)). Outside the MDE runtime, the application never reads `specs/` while it runs.

### 3. One start, by role

The application's operations are scripts named by role, `mde:install`, `mde:build`, `mde:test` (optionally `mde:test:api`, `mde:test:ui`, `mde:test:unit`), `mde:start`, and `mde:health`, each leaving what it produced where `mde verify` reads it: the test runners and coverage tools write their own output into `$MDE_RESULTS_DIR`, which `mde verify` sets ([what MDE's tools read](formats.md); [runtime scripts](../features/server/app-runtime-scripts.md)). In development, the application lists the route of each operation at `{api}/__mde/operations`, for the acceptance probe ([formats](formats.md#the-acceptance-probe)). `mde:start` brings up what the application owns (its database created, migrated and seeded), restarts its own previous run, and never kills a process it did not start; the health check identifies the application and its dependencies ([start contract](../features/server/app-start-contract.md)).

### 4. Configuration in the project-root `.env`

Every port (`WEB_PORT`, `API_PORT`, the database's), the pages' data source (`SERVER_SOURCE`, `API_BASE`), authentication (`AUTH_*`), and the log (`LOG_PATH`, `LOG_LEVEL`), with `.env.example` committed. A busy port is an error, never a move to another port; secrets never reach source, the browser, or the log ([configuration](../features/server/env-contract.md)).

### 5. Under a base path

The pages and the API run under a configurable folder (`/<app>/`, `/<app>/api/`), with a same-origin, folder-relative API base, so the Workbench's proxy and a production reverse proxy serve the application unchanged ([base path](../features/web-ui/base-path-routing.md)).

### 6. Identity

- The people who log in are the records that apply [User Account](../optional-features/security/user-account.md), and the seed's `$users` (a user who is no record, such as an administrator).
- The server resolves the acting principal once, at its request boundary (who is acting: id, roles, tenant, and the scope attributes the operations need), and enforces the [Authorization](../metamodel/design/model/authorization.md) derived from the use cases there, at every entry point, through one mechanism. The UI reflects what is permitted; it is never the only check.
- The server decides whether the caller may run an operation before it validates the input or looks the record up. In development, `{api}/__mde/session` signs in a seeded person of a given role, for the acceptance probe ([formats](formats.md#the-acceptance-probe)), and answers 404 otherwise.
- The login follows the mode the server reports: a picker of the seeded people (no authentication, or a development bypass that still issues a real session), or a sign-in form ([login page](../features/web-ui/dev-login-page.md)). A development bypass is off in production, and that is tested.
- On a Node stack, [`@ai-mde/auth`](../stacks/README.md#authentication-on-node-ai-mdeauth) provides all of it.

### 7. One request context, in the logs

Each request gets a correlation id and its principal at its boundary, carried through to every layer that serves it, never derived again further down. Every log line written while serving it carries `correlationId`, `principalId`, and `level`; the log goes to `LOG_PATH` and to stdout, with authorization headers, passwords and tokens redacted ([logging](../features/server/logging.md)). The Workbench and the Evidence read it.

### 8. One error body

Every refusal has one structured shape across the API, distinguishing invalid input, not signed in, not permitted, not found, a stale version, and a business-rule refusal. A business-rule refusal names the rule's id (`error.rule`) and a readable reason ([business-rule responses](../features/api/business-rule-responses.md)). Tests and the Evidence assert on the id, never the wording.

### 9. What the UI exposes to tests and annotations

Controls have accessible names; each section of a page is a named region; each row is named by its record's display label; important elements carry stable ids (`id` or `data-testid`) ([stable selectors](../features/web-ui/stable-selectors.md)). A related record is shown, and chosen, by its display label, never its id ([reference display](../features/web-ui/reference-display.md)). The pages follow the [UI conventions](ui.md).

### 10. Business events are recorded

When the requirements declare [Business Events](../metamodel/requirements/behavior/business-event.md), each accepted occurrence is recorded in an append-only journal, atomically with the change that caused it (or by a mechanism that cannot lose a committed fact, such as a transactional outbox), with its type, contract version, subject, time, actor, correlation id, and data. Delivery to anything else is separate, and never rewrites the record; recording does not imply event sourcing. The mechanism is yours. The journal is the event's evidence: a test of an event reads it there.

### 11. Seed data loads repeatably

Coherent fictional records, the governed values of the requirements, and the people who log in, loaded by `mde:start` on an empty database ([seed data](../features/persistence/meaningful-seed-data.md)).

## Yours to decide, and to write down

Everything else: the structure and its layers, where rules live beyond item 2, transactions and concurrency, how invariants are enforced (in the domain, in the database, or both), how the shared implementations of the Features are organized, caching, the mapping of refusals to the protocol, the test layers, and deployment within what the user chose. Use the stack's conventions and its mature libraries. The audit judges what you chose, as you wrote it, against the code.

## The proposal

Written in `specs/architecture/overview.md`, short, before anything is built on it:

- **Stack**: the chosen stack, and anything its preset leaves open.
- **Structure**: the projects, modules, or folders, in the stack's idiom, and the dependency direction between them.
- **Decisions**: the few this application needs (how a scarce resource is serialized, which invariants the database also enforces, where row scope is computed, what is an event), each with its reason and the alternative turned down. Not a restatement of this page or of general practice.
- **Shared implementations**: where each Feature the application applies is implemented, once.
- **The contract**: how each item above is met, a line each.
- **Targets in scope**: those of the stack the application keeps.
- **The architecture diagram** (`specs/architecture/diagrams/architecture.md`); an interaction diagram only where a flow is not plain from it.

The user confirms it. The first capability is then built on it and audited, its decisions judged against that working code; one that does not hold up is changed once, before the next capability copies it.
