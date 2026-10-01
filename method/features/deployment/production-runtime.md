---
type: feature
id: production-runtime
title: Production runtime baseline
origin: mde
impacts:
  - deployment
  - application-design
  - architecture
  - testing
  - documentation
default: on when deployment is in scope
---

# Production runtime baseline

## Purpose

Define the operational qualities every selected deployment mechanism must realize: one verified
artifact, external configuration/secrets, least privilege, persistence, health, observability,
safe database lifecycle, backup/restore, upgrade, rollback, and repeatable evidence.

## Applicability

Applies when this deployment mechanism or operational concern is selected for the application. Resolve environment and tool choices in Architecture and Technology Specs.

## Impact on deployment

The deployment declares its selected mechanisms; unselected Apache, cloud, container, and
orchestration mechanisms create no obligations. Every selected mechanism uses the standard root
install/build/start operations and the same immutable artifact across environments.

The runtime uses a pinned base, non-root application user, read-only application filesystem where
supported, external secrets/configuration, persistent database storage, health/readiness probes,
resource/restart policy, graceful shutdown, structured logs, and production-disabled development
facilities. Database migration and optional conversion are explicit one-shot jobs, never hidden in
every replica startup. Backup is verified before destructive apply; restore and deployment rollback
are executable and tested. No deployment claims success until health and a real smoke transaction
pass, followed by controlled teardown in evaluation environments.

## Impact on application-design

The technology stack records the artifact, selected deployment mechanism(s), runtime topology,
configuration/secrets boundary, database lifecycle jobs, backup/restore, and deploy verification
operations.

## Impact on architecture

The deployment view names ingress/published surface, application process, PostgreSQL persistence,
one-shot migration/conversion jobs, health/readiness, logs, and backup storage. It distinguishes
build-time, deploy-time, and runtime responsibilities.

## Impact on testing

Static tests reject floating base images, root runtime, baked secrets, missing health checks,
unbounded restart/resource behavior, and divergent build paths. When the selected runtime is
available, an executable production-like test builds/starts it, migrates, performs health and smoke
checks, exercises backup/restore and rollback, and tears it down.

## Impact on documentation

The operator guide is executable alongside the shipped deployment: prerequisites, configuration,
secret creation, build, migrate, optional conversion, start/stop, health, smoke, logs, backup,
restore, upgrade, rollback, troubleshooting, and evidence locations.

## Checks

- Does the design explicitly select deployment mechanisms and avoid imposing unselected mechanism
  checks or artifacts?
  · evidence: technology stack deployment axis + deploy artifacts
  · when: static
- Does the selected runtime use a pinned reproducible build, non-root execution, external secrets,
  persistent data, health/readiness, graceful shutdown, restart/resources, and structured logs?
  · evidence: deploy configuration + static deployment tests
  · when: static
- Are migration and conversion explicit one-shot jobs, with verified backup/restore and rollback,
  rather than hidden side effects of every application start?
  · evidence: deploy config + scripts + operator guide
  · when: static
- Was the selected production-like runtime actually exercised through build/start, migration,
  health, smoke, backup/restore, rollback, and teardown where its engine is available?
  · evidence: deployment report and work logs
  · when: requires-environment
