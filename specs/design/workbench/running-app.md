# The running application in the Workbench

**Decided 2026-12-09.** The user: "#2 first, eliminate need for under the hood".

The Workbench reads a running application through what the application says about itself: `/health` and `/meta`
(the [runtime schemas](../framework/runtime-schemas.md)), its model, and its page data. It shows it in the App view.
The pages' own Under the hood (the application's page, and each page's drawer) is removed: one place, for the
people building the application.

This is step 2 of the integration, with step 1 (below: the Workbench runs the application with the App Runner). Step 3
(the running application embedded, in place of the Workbench's own record views) comes later.

## Running it: the App Runner

An application on the MDE runtime (its `package.json`'s `start` is `mdex-app start`, as the starter writes it) is run
by the App Runner, in the App view (`{{appstatus}}`, AppRunService):

- **Its state is the application's own:** running (its process and address), stopped, or unhealthy (and why), from
  the App Runner's status, whoever started it (the App view, a terminal, `npm start`). Polled every 5 seconds.
- **Its commands:** Start (stopped), Restart and Stop (running), Build (`build`) and Test (`verify`): the starter's
  scripts, run as the App view runs any, with their output. One of start, restart and stop at a time.
- **Launch** opens the application's address while it runs.
- **It outlives the Workbench**, as one started from a terminal does.
- **The Workbench never starts a runtime of its own for it.** A request about records when nothing answers is
  refused (503: start it in the App view), where before the Workbench started `mde runtime` on its port, with no
  record the App Runner knew of.

An application with the `mde:` scripts (`mde:build`, `mde:test`, `mde:start`) is run by them, as before.

## Reading, never starting

- **Where:** the application's runtime address, by the rule every client follows: the `.env`'s `MDE_RUNTIME_URL`,
  else `MDE_RUNTIME_PORT`, else 3092.
- **What:** GET only, of `/health`, `/meta` and its parts, `/model`, and an entity's records (`/api/<Entity>`). Any
  other path is refused.
- **Never starts it.** When nothing answers, the view says "Not running", and the App view's Start runs it.
- **As whom:** the Workbench, with the token the runtime wrote at its start (`.runtime-token` beside its log), so a
  developer sees every record. With no token, it reads as the application's super-user role when `/meta` names one,
  else as no one in particular (no logins: any role is accepted).
- **Its route:** `GET /api/app-meta/<path>` (the running-app family), returning `{ running, status, ms, body }`.

## What the App view shows: `{{appmeta}}`

Below the build, test and run status, four tabs:

- **Server:**
  - the address, the application, the runtime and its version, the model;
  - persistence, authentication, the page designer, the super-user role, the project folder;
  - health, with how long it took to answer, and Check again.
- **APIs:**
  - the application's operations (`/meta/api`, OpenAPI 3.1), by entity: method, path, what it does, who may call it,
    the rules it can refuse with;
  - a search;
  - the runtime's own endpoints.
- **Meta model:** the parts `/meta` lists, each with its runtime schema; the entities with their attributes, states,
  operations and relationships (a composition marked). Each answer can be opened in the Workbench's JSON viewer
  (json-view: tables for what repeats, a labeled structure for the rest, the source folded below).
- **Pages:** (the Workbench needs `@omnibuilder/pages`, a dependency of the tools: `npm install` there) every page the application draws, built as its pages build them (`@omnibuilder/pages`' `templatePages`: the built-in
  templates, dashboards and profiles, then any registered; from `/model` and `/meta/ui`, saved layouts applied), with who may use each (the page catalog).
  For the page chosen:
  - its **data map**: the panels, the context between them (a list *chooses*, the others read `where field =
    {context}`), and the filters (a Filter panel narrows the panels it applies to), drawn;
  - its **panels**: each one's list, condition, choice, filters, and fields (property, control, edited);
  - its **APIs**: the reads it makes (`GET /api/<Entity>`, with the records there) and each operation its panels offer,
    as a request, with who may run it;
  - its **data**: each list's shape (each field's type) and its records, in the Workbench's JSON viewer.

## What is no longer shown

A page's unsaved changes, what Save would send, and the requests a page made were the page's own state in a
person's browser. The Workbench cannot see them; they are not shown. When the running application is embedded in the
Workbench (step 3), its bridge can report them.

## Why the Workbench, not the application

- **One place** for the people building the application. A person using it never needed the server's address or the
  page's JSON.
- **No hidden pages in production.** The application's Under the hood was there for anyone signed in.
- **The Workbench knows the design.** It can later show the running application against the design (a design
  changed since the application started).
