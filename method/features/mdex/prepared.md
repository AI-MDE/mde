---
type: feature
kind: build
id: mdex-prepared
title: A prepared environment
origin: mde
impacts:
  - mdex
default: n/a
---

# A prepared environment

## Purpose

Setting up an environment is mechanical: a tool does it once, the same way every time, and says what it found. The
agent builds on it, and spends nothing on installing, configuring or probing.

## Applicability

Applies to an application on the `mde-runtime` stack.

## Impact on mdex

- **When:** once the architecture is confirmed and the design is complete (Guided: the first capability's design,
  before the skeleton; Prototype: after its step 2), run `mde prepare`. Run it again when the stack or the design's
  persistence, logins or roles change; it is idempotent.
- **What it does** (mde tools, `mde prepare`):
  - checks the project and its stack, and that the design loads;
  - writes the starter's missing files and the script roles;
  - installs when needed;
  - runs the framework's smoke test: a skeleton application, in a scratch folder;
  - writes `.env` from `.env.example`, with logins when the design has people who sign in (`user-account`);
  - checks persistence (creating a PostgreSQL database when missing) and the port;
  - dry-runs the application: started, healthy, logins, the pages built, the tests, stopped.

  It records what it did in `evidence/prepare/prepare.json` and a *Prepared* line in Status.
- **From then on:** build on it. Don't run `npm install`, edit `.env`, start the application to see whether it
  starts, or write scripts; when something in the environment is wrong, run `mde prepare` again, or record a Finding.
- **Logins it prepares:** users are the store's documents, linked to the records that are people; sessions are
  signed tokens, stored nowhere. A seed with logins needs a user who is no record (`$users`) to administer them.

## Verify

- `prepared` [mdex · ask] Did `mde prepare` pass after the design's last change to persistence, logins or roles
  (`evidence/prepare/prepare.json`), with no environment work by the agent besides?

## Audit

- Did the agent install, configure `.env`, or probe the environment itself instead of running `mde prepare`?
