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

## Features

Compiled from the Features that impact this Target (`impacts: [documentation]`). Apply each one's *Impact on documentation* section and its Checks to the outputs in scope.

- [Capability docs (scope-specific)](../../features/documentation/capability-docs.md): Work that implements or changes a capability also produces **its** docs — scoped to what it built, not the whole application.
- [Capability vertical slices (source)](../../features/server/capability-vertical-slices.md): When the app is capability-based, source is organized by capability/vertical slice — matching the architecture's slices.
- [Change rationale](../../features/documentation/change-rationale.md): A reviewer can understand **what changed and why** — the documentation explains the change, not just the end state.
- [Changelog](../../features/documentation/changelog.md): Provide a human-readable account of meaningful application changes when requested by the project, so a reviewer can understand **what changed and why**, not just the end state.
- [Evidence attachment](../../features/documentation/evidence-attachment.md): Verification evidence is attached to the relevant work, with the kinds of evidence distinguished — so a reviewer can find proof, not just claims.
- [Governed data conversion](../../features/integration/data-conversion.md): Move bounded existing/external datasets into an application's governed production model without confusing conversion with schema migration, seed data, interactive import, or continuous ETL.
- [Implementation coverage matrix](../../features/documentation/code-coverage-matrix.md): Show which required operations are realized at applicable application surfaces, separately from execution/test coverage.
- [Operator guide (install / deploy / run)](../../features/documentation/operator-guide.md): A deployable app ships a runbook for whoever installs, deploys, and operates it — covering setup, deployment for the in-scope target, and troubleshooting of common operational issues.
- [Production runtime baseline](../../features/deployment/production-runtime.md): Define the operational qualities every selected deployment mechanism must realize: one verified artifact, external configuration/secrets, least privilege, persistence, health, observability, safe database lifecycle, backup/restore, upgrade, rollback, and repeatable evidence.
- [Release notes](../../features/documentation/release-notes.md): Explain user-visible changes, migration implications, and known limitations in a release.
- [Stale-doc detection](../../features/documentation/stale-doc-detection.md): Stale screenshots/docs are **flagged**, not silently kept — outdated documentation is surfaced rather than left to mislead.
- [User guide (whole-system, end-user)](../../features/documentation/user-guide.md): A UI-bearing app ships one consolidated, whole-system manual an end user reads to operate the application — distinct from the per-use-case walkthroughs, which each trace a single actor path.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
