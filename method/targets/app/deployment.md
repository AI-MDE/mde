---
type: target
id: deployment
title: Deployment
---

# Deployment

What a good deployment looks like, and how to check it: the application runs in a target environment by a repeatable, documented path, never undocumented manual steps. Deployment concerns are explicit, reproducible, and consistent with the stack and the standard operations ([discoverable application operations](../../features/server/standard-root-operations.md)).

## Applies when

- a deployment is in scope: the work selects, creates, or changes how the application is deployed.

## Governs

The deployment configuration and its runtime, for the mechanisms the application selected.

## Outputs

| Output | Where | When |
|---|---|---|
| Deployment configuration | `deploy/` | always |
| Operations guide | `<app>/docs/operations-guide.md` ([documentation](documentation.md)) | always |

## Features

Compiled from the Features that impact this Target (`impacts: [deployment]`). Apply each one's *Impact on deployment* section and its Checks to the outputs in scope.

- [Apache folder deployment (reverse-proxy, not ports)](../../features/deployment/apache-folder-deploy.md): When `apache-folder` is explicitly selected, the app is served by **Apache under URL folders** (`https://host/<app>/`, `https://host/<app>/api/`, `https://host/workbench/`) via **reverse proxy** — **not** by exposing raw ports to users.
- [Cloud deployment](../../features/deployment/cloud-deployment.md): When `cloud` is explicitly selected, getting the application into its cloud target is a **documented, repeatable pipeline**, not a sequence of console clicks — so a deploy is reproducible and a rollback is possible.
- [Containerization (Docker)](../../features/deployment/containerization.md): When `container` is explicitly selected, the application builds into a **container image** by a committed, reproducible recipe — so it runs the same way on any host, with no "works on my machine" drift.
- [Orchestration (Kubernetes)](../../features/deployment/orchestration.md): When `orchestration` is explicitly selected and the application is deployed to an orchestrator, its runtime shape — replicas, config, secrets, health, resources — is declared **as committed manifests**, not configured by hand in a cluster.
- [Production runtime baseline](../../features/deployment/production-runtime.md): Define the operational qualities every selected deployment mechanism must realize: one verified artifact, external configuration/secrets, least privilege, persistence, health, observability, safe database lifecycle, backup/restore, upgrade, rollback, and repeatable evidence.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
