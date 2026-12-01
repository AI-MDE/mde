---
type: feature
kind: build
id: production-runtime
title: Production runtime baseline
origin: mde
impacts:
  - deployment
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

- The deployment mechanisms are selected explicitly and recorded with the architecture; an unselected one creates no obligations. Every mechanism deploys the one artifact the standard build makes.
- Production holds what the user expects of it: configuration and secrets from the environment, never in the artifact; health and readiness wired to the health check; development facilities (the login picker, the bypass) off; migrations and data conversion as explicit one-shot jobs; backup, restore and rollback that work.
- No deployment claims success until health and a real smoke transaction pass. The operator guide covers it end to end.

## Verify

- `runtime-exercised` [deployment · ask] Was the production-like runtime actually exercised (build, start, migrate, health, smoke, backup and restore, rollback, teardown) where its engine is available?

## Audit

- Are the deployment mechanisms selected explicitly, with no obligations imposed by unselected ones?
- Does every mechanism use the standard operations and one immutable artifact?
- Does the runtime use a pinned build, non-root execution, external secrets, persistent data, health and readiness, graceful shutdown, restart and resource policy, and structured logs?
- Are migration and conversion one-shot jobs, with verified backup and restore and a tested rollback?
- For each selected mechanism (container, orchestration, cloud, reverse-proxy folders): is its configuration committed, declarative, parameterized, and consistent with the rules above?
- Is the operations guide executable against the shipped deployment?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on application-design

The technology stack records the artifact, selected deployment mechanism(s), runtime topology,
configuration/secrets boundary, database lifecycle jobs, backup/restore, and deploy verification
operations.

### Impact on architecture

The deployment view names ingress/published surface, application process, PostgreSQL persistence,
one-shot migration/conversion jobs, health/readiness, logs, and backup storage. It distinguishes
build-time, deploy-time, and runtime responsibilities.

### Impact on testing

Static tests reject floating base images, root runtime, baked secrets, missing health checks,
unbounded restart/resource behavior, and divergent build paths. When the selected runtime is
available, an executable production-like test builds/starts it, migrates, performs health and smoke
checks, exercises backup/restore and rollback, and tears it down.

### Impact on documentation

The operator guide is executable alongside the shipped deployment: prerequisites, configuration,
secret creation, build, migrate, optional conversion, start/stop, health, smoke, logs, backup,
restore, upgrade, rollback, troubleshooting, and evidence locations.
