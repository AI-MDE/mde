---
type: architecture
name: mdex-application
title: An application on the MDE runtime
description: What every application built with MDE provides, our default and preferred architecture, so that MDE's tools, the Workbench, the audit, and the user can work with it. The application is its design on the MDE runtime's framework, which is its architecture; it runs on the mde-runtime stack, with its data in JSON files or in PostgreSQL.
default: true
stacks:
  - mde-runtime
  - mde-runtime-postgres
layers:
  - The design (specs/design/), read by the runtime as data
  - The runtime: the API, rules, transactions, persistence, logins
  - The framework's pages, by convention, designed in place
  - Entity Classes, only for what the design can't say
---

# An application on the MDE runtime

The architecture is the framework's, not proposed for each application: the runtime reads the design as data and
gives the API, validation, rules, transactions, refusals, persistence (JSON or PostgreSQL), logins and authorization;
`@omnibuilder/pages` draws the pages from the design; the starter and the App Runner give the tooling. Choosing it chooses
the MDE runtime, and only where its data is kept is asked: [`mde-runtime`](../stacks/mde-runtime.yaml), JSON files (a
prototype, a demo; the default), or [`mde-runtime-postgres`](../stacks/mde-runtime-postgres.yaml), PostgreSQL,
relational throughout (the application itself; the AI writes its migrations). `mde init` and the Workbench's setup
offer only those two.

| Layer | What it is | Written by |
|---|---|---|
| The design | `specs/design/`: a `design.json` per capability, `authorization.json`, `catalog.json`, `ui.json`, `pages/<page id>.json` | the AI, from the requirements |
| The runtime | `@omnibuilder/runtime`: the API (`/api`, `/meta`), rules, transactions, persistence, logins (`@omnibuilder/auth`) | the framework |
| The pages | `@omnibuilder/pages`: a profile page per main entity, dashboards, navigation by role, designed in place | the framework; pages of the application's own only where a profile page can't serve |
| Entity Classes | `app/backend/`: a code rule's method, a custom operation, a hook | the AI, only where needed |

**What it is held to:** the [`mdex` Target](../targets/app/mdex.md), with the application design and UI design
Targets for the design, and the [MDE application contract](overview.md), which the runtime already meets for the
application (one port, the script roles, configuration from `.env`, health, logins).

**When to choose it:** an application whose behaviour the design can say, with code only for the rules a condition
can't express. For an application that needs its own backend (a stack the runtime isn't, integrations the framework
doesn't give), choose the [MDE application contract](overview.md) and a full stack.
