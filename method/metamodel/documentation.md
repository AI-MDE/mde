---
type: concept-type
title: Documentation
description: The guides that ship with the application, for its users, administrators, and operators.
icon: 📚
---

# Documentation

The guides that ship with the application. They are part of the product, so they live in the App area, in its `docs/` folder (`app/docs/` when the App area is `app/`, located through `mde.json`). They are not proof of the product; the [Evidence Package](evidence/evidence-package.md) reports whether they exist and links to them.

- `<app>/docs/user-guide.md` — how an end user operates the application, task by task, for each role.
- `<app>/docs/admin-guide.md` — how an administrator configures it and manages users, roles, and reference data.
- `<app>/docs/operations-guide.md` — how to install, configure, start, stop, back up, upgrade, and troubleshoot it.

Include a guide only when it applies: a user guide when there is a user interface, an operations guide when the application is deployed.

## User guide

The manual an end user reads to get their work done, written for a non-technical user. It is organized around the [Use Cases](requirements/use-case.md): it explains how to perform each one.

1. **Getting started** — what the application is for, who uses it (each role), how to sign in, and the main screens and navigation.
2. **One section per use case**, grouped by the role that performs it:
   - the goal, in the user's terms, and who can do it;
   - what must be true first (preconditions), in the user's terms;
   - the steps, in order, as the user does them: which screen, what to enter or choose, what to press. **A screenshot at every step** shows the screen at that point;
   - the result: what the user sees when it succeeds;
   - what can go wrong: each alternate or rejected outcome (for example a business rule refusing the action), what the user sees, and what to do about it.
3. **Reference** — terms from the [Glossary](requirements/glossary.md) the user meets on screen.

Keep it in `<app>/docs/user-guide.md`; when it grows large, one page per use case in `<app>/docs/user-guide/<use-case>.md`, linked from the guide. Screenshots live beside it in `<app>/docs/screenshots/<use-case>/`, taken from the running application — preferably captured by the UI test that proves the use case, so they are refreshed whenever it runs.

## Operations guide

The runbook for whoever installs, deploys, and runs the application (not develops it), when a deployment is in scope:

- prerequisites and configuration: environment variables, database connection, ports;
- install and build;
- deployment, for the selected deployment target (for example behind a reverse proxy, in a container, or in the cloud);
- starting, stopping, and checking health;
- troubleshooting common problems: a failed database connection, migrations or seed data, port conflicts, base-path or proxy issues.

Every value and command comes from the application's actual configuration and start scripts, never invented.

## Admin guide

How an administrator configures the application and manages users, roles, and reference data, when the application has administration functions.

## Rules

- Guides describe the application as built, matching its actual pages, commands, and configuration, not the intended design.
- Update the documentation in the same step as the change it describes, and only what the change affects: the user guide sections of the use cases it changed (and their screenshots), the operations guide when configuration or deployment changed, and the API documentation when a contract changed.
- A guide or screenshot that no longer matches is a [Finding](work/finding.md), never left as if current.

## Checks

- When there is a user interface, does the user guide explain how to perform every implemented use case, step by step with a screenshot per step, including its result and what can go wrong? A use case that is missing, a step without a screenshot, or a screenshot that no longer matches the interface fails.
- Does the guide start with what the application is for, its roles, sign-in, and navigation?
- When a deployment is in scope, does the operations guide cover configuration, install, deployment for the selected target, start, stop, health, and troubleshooting, using the application's real configuration and scripts? One missing install or deployment steps fails.
- Did each change update the documentation it affected?
- Does each guide match the application as built?
