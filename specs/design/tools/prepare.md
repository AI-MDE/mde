# `mde prepare`: the environment made ready before the build

**Built 2026-12-10** in tools 0.4.77 and Method 0.7.5 (`mde prepare`, `src/cli/prepare.ts`; the skeleton, mdex `apps/skeleton`). Proposed the same day (the user: "we need to prepare for next time, to setup the
runtime and dry-run everything … our scripts need to do this before the Agent"; "how about user, user_session?";
"the mde command will be invoked by the agent once a target is selected and design is completed").

## Why

In the requirements benchmark (`benchmarks/req`), the agent did setup the tools should have done: it wrote build
scripts by hand, ran `npm install` mid-run, and probed whether the application could start. That was about 560K input
tokens, 7 model calls and a correction, and a class of detours (missing scripts, a failing verify, guessing). Setting
up an environment is mechanical: a tool does it once, the same way every time, and says what it found.

## When

**The agent runs it, once the architecture is confirmed and the design is complete**, before it builds anything
on them:

- **Guided:** after the architecture step and the first capability's design, before the skeleton. Again when the
  stack or the design's persistence, logins or roles change (`mde prepare` is idempotent).
- **Prototype on the runtime:** after step 2 (the data), before the application is run.
- **Never before:** without a stack and a design, there is nothing to prepare for.

From then on the agent builds on what was prepared: **it doesn't install, configure, or probe the environment
itself.** When something is wrong with it, it runs `mde prepare` again, or records a Finding.

## What it does, on the `mde-runtime` stack

Each step reports passed or failed, with what it found; a failure stops the steps that depend on it.

| # | Step | What it does | Fails when |
|---|---|---|---|
| 1 | **The project** | `mde.json`; its Method against the installed one (an older one: suggests `mde update`) | no manifest |
| 2 | **The stack and the design** | the stack from `specs/architecture/overview.md`; the design valid against the runtime's schemas (`specs/design/`), as the runtime will load it | no stack confirmed; the design doesn't load |
| 3 | **The framework** | the `@omnibuilder/*` packages resolve (by path to an mdex beside it, or a published version); the starter's files present (missing ones written, none overwritten); the five script roles declared | a package can't be found |
| 4 | **Install** | `npm install`, only when `node_modules` is missing or `package.json` changed since the last prepare | it fails |
| 5 | **Persistence** | `json`: the data folder writable. `postgres`: connect with `.env`'s settings, create the database when missing, create the runtime's own tables (`mde_documents`, `mde_history`) up front | it can't connect |
| 6 | **Logins**, from the design | an entity applies `user-account` → `AUTH_MODE=local`: `AUTH_SECRET` written to `.env` when missing (random, 32+ characters; `.env` is never committed), `AUTH_ADMIN_ROLE` named, the seed's `$users` holding an administrator; in development `AUTH_DEV_PASSWORD` and `AUTH_BYPASS=1`. No `user-account` → `AUTH_MODE=none` | logins are needed and no administrator can sign in |
| 7 | **The port** | `MDE_RUNTIME_PORT` free, or held by this same application. Held by another program (another application, most often), the next free port after it is written to `.env`, and the other program is left alone | it and the 99 ports after it are all held |
| 8 | **Dry run** | `mde:start`; `/health` and `/meta` answer with the design's entities; with logins, a seeded user signs in (`/auth/login`, or `/api/__mde/session` in development), reads a record with the token, a request with no session is `401`, a role without a grant `403`; `mde:build` (the pages); `mde:test` (what tests there are); `mde:stop` | any of them, with its log |
| 9 | **The record** | `evidence/prepare/prepare.json` (each step, its result, the versions), and a line in Status: *Prepared 2026-…: framework x.y, installed, persistence json, logins local, dry run passed* | – |

**Users and sessions, as the framework keeps them** (so there is no session table to prepare):

- **Users** are the store's documents (collection `users`): in `app/data/data.json` on JSON, in `mde_documents` on
  PostgreSQL. Each is linked to the record that is that person (`user-account`); the seed's `$users` are those who
  are no record.
- **Sessions are stateless:** an HMAC-signed token in an `HttpOnly` cookie or a bearer token, valid for
  `AUTH_SESSION_HOURS`. Nothing stores them. A session can't be revoked before it expires (a disabled user is
  refused at each request); five wrong passwords lock an email for 15 minutes, in the process's memory.
- **Server-side sessions** (a session store, revocable, shared across instances) would be a change to
  `@omnibuilder/auth`, decided apart from this.

## The skeleton application

A tiny, known-good application in mdex (`apps/skeleton`): one capability, a parent entity with a composition child,
a code rule, a transition, an entity applying `user-account`, two roles, an administrator in `$users`, a seed, and
tests of each. Everything agents rely on, in miniature.

- **Before every prepare** (decided), `mde prepare` copies it into a scratch folder, links the same framework packages, and runs the same
  dry run on it: start, the API, refusals per role, logins (sign in, a wrong password refused, `401`, `403`, a
  disabled user refused), the pages built, the tests, stop.
- **Its use:** run first, it separates "the framework or its install is broken" from "the project is". It is also
  the runtime's end-to-end test in CI.

## In the Method

- **The bootstrap:** when Status records the project as prepared, build on it; don't install, configure or probe the
  environment.
- **[The `mdex` Target](../../../method/targets/app/mdex.md):** a Feature for the preparation, with its check (the
  last `mde prepare` passed, after the design's last change).
- **The stage pages** (Guided's architecture and capabilities, Prototype's step 2): when to run it.
- **Other stacks** prepare the same way, each by its own preparer (install, database, migrations, logins, dry run),
  as they're needed; the runtime's comes first.

## Decided (2026-12-10)

1. **`mde prepare` writes `.env` itself:** the secret, the login mode, the admin role, the development settings,
   and says what it wrote. `.env` stays this machine's, never committed.
2. **The smoke test runs before every prepare:** the skeleton first, then the project. `mde prepare` without
   `--smoke` is no longer an option; a failed smoke test stops the prepare, naming the framework as the cause.

4. **Persistence stays `.env`'s for now (2026-12-10):** JSON unless `.env` says `MDE_PERSISTENCE=postgres`. Later: the
   architecture records the persistence (JSON for a prototype; chosen for a build, PostgreSQL for real data), and
   `mde prepare` follows it, stopping, or assuming local defaults, when PostgreSQL's settings are missing.
3. **Server-side sessions: later, before production, not part of `mde prepare`.** Stateless sessions serve
   prototypes, demos, benchmarks and internal tools. Before an application with real users goes to production,
   `@omnibuilder/auth` gets a session store (the store's documents, beside the users), revoked on logout and when a
   user is disabled, with a shared lockout, behind an option (`AUTH_SESSIONS=server`; stateless stays the default).
   Prepare then needs nothing more: the store already holds documents.
