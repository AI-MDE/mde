# Draft: the MDE application contract

A proposal, not the Method. It would replace the guidance in `method/architecture/` (about 5,700 words), as [architecture-review.md](architecture-review.md) proposes. The facts in it are taken from the current Features (`app-start-contract`, `app-runtime-scripts`, `env-contract`, `base-path-routing`, `business-rule-responses`, `dev-login-page`, `stable-selectors`, `logging`) and from `architecture/domain-and-access.md` and `business-events.md`. Item 9 needs checking against the Workbench's code before this is adopted.

---

```markdown
---
type: architecture
name: mde-application-contract
title: MDE application contract
description: What every application built with MDE must provide, whatever its architecture, so that MDE's tools, the Workbench, the audit, and the user can work with it. The architecture itself is the builder's to propose.
---

# MDE application contract

You design the application's architecture. Propose it for this application, in the idiom of its
stack (the structure a developer who knows the stack but not MDE expects), and the user confirms
it before anything is built on it. Whatever you choose must provide the items below: MDE's tools,
the Workbench and the audit depend on each, and nothing else about the structure. Where a stack
has templates for an item, use them rather than writing it again.

## The contract

1. **Each capability's code can be found.** A folder, namespace or module per capability of the
   requirements, named for it, holds or leads to its code, so that a requirement can be followed
   into the code by a reviewer, the audit and the Workbench. How the layers sit inside or across
   capabilities is yours.

2. **The model is typed code, and the Specs are not read at runtime.** Each entity is declared once
   in the stack's own terms; requests and responses are types; business rules are on the domain
   types or named units of their own. Outside the MDE runtime, the application never reads
   `specs/` while it runs.

3. **One start, by role.** The application's operations are scripts named by role: `mde:install`,
   `mde:build`, `mde:test` (and optionally `mde:test:api`, `mde:test:ui`, `mde:test:unit`),
   `mde:start`, `mde:health`, each leaving what it produced where `mde verify` reads it
   ([runtime scripts](../features/server/app-runtime-scripts.md)). `mde:start` brings up what the
   application owns (its database created, migrated and seeded), restarts its own previous run,
   and never kills a process it did not start; the health check identifies the application and its
   dependencies ([start contract](../features/server/app-start-contract.md)).

4. **Configuration in the project-root `.env`.** Every port (`WEB_PORT`, `API_PORT`, the
   database's), the data source (`SERVER_SOURCE`, `API_BASE`), authentication (`AUTH_*`), and the
   log (`LOG_PATH`, `LOG_LEVEL`), with `.env.example` committed. A busy port is an error, never a
   move to another ([env contract](../features/server/env-contract.md)).

5. **Under a base path.** The pages and the API run under a configurable folder (`/<app>/`,
   `/<app>/api/`), with a same-origin, folder-relative API base, so the Workbench's proxy and a
   production reverse proxy serve it unchanged ([base path](../features/web-ui/base-path-routing.md)).

6. **Identity as the Workbench and the tests use it.**
   - The people who log in are the records that apply [User Account](../optional-features/security/user-account.md),
     plus the seed's `$users`.
   - The server resolves the acting principal once, at its request boundary, and enforces the
     [Authorization](../metamodel/design/model/authorization.md) derived from the use cases there; the UI
     only reflects it.
   - The login follows the mode the server reports: a picker of the seeded people (no
     authentication, or a development bypass that issues a real session), or a sign-in form
     ([login page](../features/web-ui/dev-login-page.md)). On a Node stack, `@omnibuilder/auth` provides
     all of it.

7. **One request context, in the logs.** Each request gets a correlation id and its principal at
   the boundary, and every log line written while serving it carries `correlationId`,
   `principalId` and `level`. The log goes to `LOG_PATH` and stdout, with secrets redacted. The
   Workbench and the Evidence read it.

8. **One error body.** Every refusal has one structured shape across the API; a business-rule
   refusal names the rule's id (`error.rule`) and a readable reason. Tests and the Evidence assert
   on the id, never the wording.

9. **What the UI exposes to tests and annotations.** Controls have accessible names; each section
   of a page is a named region; each row is named by its record's display label; important
   elements carry stable ids (`id` or `data-testid`)
   ([stable selectors](../features/web-ui/stable-selectors.md)). Related records are shown by
   their display label, never an id.

10. **Business events are recorded.** When the requirements declare Business Events, each accepted
    occurrence is recorded in an append-only journal, atomically with the change that caused it,
    with its type, version, subject, time, actor, correlation id and data; delivery to anything
    else is separate and never rewrites the record. The mechanism (a shared recorder, an outbox
    table) is yours.

11. **Seed data loads repeatably.** Coherent fictional records, the governed values from the
    requirements, and the people who log in, loaded by `mde:start` on an empty database
    ([seed data](../features/persistence/meaningful-seed-data.md)).

## Yours to decide, and to write down

Everything else: the structure and its layers, where rules live beyond item 2, transactions and
concurrency, how invariants are enforced (in the domain, in the database, or both), how the
shared implementations of the Features are organized, caching, error mapping, the test layers,
and deployment within what the user chose. Use the stack's conventions and mature libraries.

## The proposal

Write it in `specs/architecture/overview.md`, short, before the skeleton:

- **Stack**: the chosen stack, and anything the preset leaves open.
- **Structure**: the projects, modules or folders, in the stack's idiom, and the dependency
  direction between them.
- **Decisions**: the five to ten this application needs (how capacity is serialized, which
  invariants the database also enforces, where row scope is computed, what is an event), each
  with its reason and the alternative turned down. Not a restatement of this page or of general
  practice.
- **Shared implementations**: where each Feature the application applies is implemented, once.
- **The contract**: how each item above is met, a line each.
- **The architecture diagram** (`specs/architecture/diagrams/architecture.md`). An interaction
  diagram only where a flow is not obvious from it.

The user confirms it. The first capability is then built on it and audited, the decisions judged
against that working code; one that does not hold up is changed once, before the next capability
copies it.
```

---

## Notes on the draft

- **About 1,000 words, in place of 5,700.** It replaces `mdex-application` as the one entry in `architecture/`. `mde init` and the setup wizard would list it in place of the architecture choice, or drop that choice.
- **Every item is something a tool, the Workbench, the audit or the tests read.** Items 1, 2 and 10 are the only ones that constrain the code's structure, and each says what is required, not how to build it.
- **Where the dropped material goes.**
  - The general advice in `architecture/` becomes audit questions for the Targets that judge code: server, persistence, API and web UI.
  - The UI conventions and page vocabulary move to the UI design Target.
- **Item 9 is the one to check against the Workbench.** The annotation feature needs some way to anchor a note to a page element, and the draft assumes it uses the selectors and named regions from `stable-selectors`. If the Workbench depends on anything more (a data attribute, the route shape), it belongs here.
- **Stacks.** Each preset keeps its technology choices, its auth package, its Features and its Targets, and gains a pointer to its templates once they exist (the modernization review's step 4).
