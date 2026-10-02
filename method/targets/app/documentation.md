---
type: target
id: documentation
title: Documentation
---

# Documentation

What good documentation looks like, and how to check it: the guides that ship with the application, and the release notes that tell its users what changed. Their shape is defined by the [Documentation](../../metamodel/documentation.md) and [Release Notes](../../metamodel/work/release-notes.md) concepts.

## Applies when

- the work implements or changes behavior a user, administrator, or operator sees;
- the work changes configuration, deployment, or an API contract;
- the work prepares a release.

## Governs

[Documentation](../../metamodel/documentation.md) (user, admin, and operations guides) and [Release Notes](../../metamodel/work/release-notes.md).

## Outputs

| Output | Where | When |
|---|---|---|
| User guide | `<app>/docs/user-guide.md`, screenshots in `<app>/docs/screenshots/` | when there is a user interface |
| Admin guide | `<app>/docs/admin-guide.md` | when the application has administration functions |
| Operations guide | `<app>/docs/operations-guide.md` | when a deployment is in scope |
| Release notes | `work/current/release-notes.md` | when a release is prepared |

## Rules

### Guides

- Guides describe the application as built, matching its actual pages, commands, and configuration, not the intended design. Every value and command in the operations guide comes from the application's real configuration and start scripts, never invented.
- Update the documentation in the same step as the change it describes, and only what the change affects: the user guide sections of the use cases it changed (and their screenshots), the operations guide when configuration or deployment changed, and the API documentation when a contract changed.
- A guide or screenshot that no longer matches is a [Finding](../../metamodel/work/finding.md), never left as if current.
- User guide screenshots are taken from the running application, preferably captured by the UI test that proves the use case, so they are refreshed whenever it runs.

### Release notes

- Derive the notes from the Git range since the previous release, the actual outputs, and the verification results; never from intentions or plans.
- Do not repeat Git history commit by commit: group and explain what matters to a user, and give the reason behind each change.
- Disclose every known limitation the release ships with, each one accepted by the user.
- At release, the notes become the release tag's message, the lasting record. A project that keeps a `CHANGELOG.md` adds each release's notes to it, newest first; Git stays authoritative for versions.

## Checks

- When there is a user interface, does the user guide explain how to perform every implemented use case, step by step with a screenshot per step, including its result and what can go wrong? A missing use case, a step without a screenshot, or a screenshot that no longer matches the interface fails.
- Does the user guide start with what the application is for, its roles, sign-in, and navigation?
- When a deployment is in scope, does the operations guide cover configuration, install, deployment for the selected target, start, stop, health, and troubleshooting, using the real configuration and scripts? Missing install or deployment steps fail.
- Did each change update the documentation it affected, and does each guide match the application as built?
- Do the release notes describe the actual release scope, matching the Git range, with every known limitation disclosed and accepted?

## Features still to fold

Until they are folded into their own areas' Targets, these Features still apply, with their Checks:

- [capability-vertical-slices](../../features/server/capability-vertical-slices.md)
- [data-conversion](../../features/integration/data-conversion.md)
- [production-runtime](../../features/deployment/production-runtime.md)
