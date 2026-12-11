---
type: feature
kind: build
id: framework-first
title: Framework first
origin: mde
impacts:
  - mdex
default: n/a
---

# Framework first

## Purpose

On the MDE runtime, the application is its design and the framework. What every application on it needs, the
framework already is: the API, validation, rules, transactions and refusals; persistence; logins and authorization;
the pages; the tooling and the App Runner. The AI writes only what the framework cannot know.

## Applicability

Applies to an application on the `mde-runtime` stack. Begin from the starter (`mde init --stack mde-runtime`): the
application starts (`npm start`) and shows its pages before anything is written.

## Impact on mdex

**Read the runtime's guide, not the framework's source:** `docs/building-an-application.md` in the mdex repository
(the stack's `guide`). It says what to write, in what format, and what the framework already does.

**What the application writes, and nothing else:**

| What | Where |
|---|---|
| The design, compiled from the requirements | `specs/design/`: a `design.json` per capability, `authorization.json` (`mde authorization`), `catalog.json`, `ui.json` (navigation, style) and a file per page in `pages/` for what the conventions don't choose |
| Entity Classes, only for what the design can't say | `app/backend/` (see the Entity Classes Feature) |
| Sample records | `app/data/seed.json` |
| Tests of its rules and of who may do what | `app/tests/` (see the tests Feature) |
| A page of its own, only where a profile page can't serve | `app/frontend/` (see the pages Feature) |

**What it never writes:** a server, a router or a controller; data access, SQL or migrations; login, sessions or
authorization code; a page for what a profile page shows; build or run scripts, or tooling the starter gives. When
the framework can't do something the application needs, say so and record it as a limitation or a Question; don't
work around it with code of its own.

**The starter's files stay the starter's:** `package.json`'s scripts (the App Runner's, and the Method's roles over
them), `app/frontend/vite.config.ts`, `index.html`, `tsconfig.json`. An application adds to them only what its own
code needs (a dependency of an Entity Class).

## Verify

- `framework-not-rewritten` [mdex · ask] Does the application hold only its design, its Entity Classes, its seed,
  its tests and pages of its own where a profile page can't serve: no server, router, data access, SQL, login or
  authorization code, and no replaced starter file?

## Audit

- Is anything the framework gives written again by the application (an endpoint, a query, a login, a page a
  profile page shows, a script)? Name each, with the framework part that already does it.
- Where the framework could not do something, is it recorded as a limitation or a Question, not worked around?
