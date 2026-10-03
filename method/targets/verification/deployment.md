---
type: verification-view
title: Verification — deployment
---

# Verification — deployment — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the deployment target: these check blocks live
     HERE and nowhere else. targets/app\deployment.md holds the
     generation behavior; targets/audit/deployment.md holds the audit concerns. -->

### Apache folder deployment (reverse-proxy, not ports)  `[feature: apache-folder-deploy]`

- When reverse-proxy folders are selected: is the proxy configuration produced and committed, mapping each folder to its configured port, with only the proxy public and the folders matching the application's base paths?

### Cloud deployment  `[feature: cloud-deployment]`

- When a cloud is selected: is the deploy path committed and documented, with secrets from the cloud's store, a documented rollback, and environments parameterized from one definition?

### Containerization (Docker)  `[feature: containerization]`

- When containers are selected: is the recipe committed and reproducible, built through the standard operations, with pinned bases and configuration from the environment?

### Orchestration (Kubernetes)  `[feature: orchestration]`

- When orchestration is selected: are the manifests committed, declarative, and parameterized per environment, with secrets referenced, probes on the health check, and resource limits?

### Production runtime baseline  `[feature: production-runtime]`

- Are the deployment mechanisms selected explicitly, with no obligations imposed by unselected ones?
- Does every mechanism use the standard operations and one immutable artifact?
- Does the runtime use a pinned build, non-root execution, external secrets, persistent data, health and readiness, graceful shutdown, restart and resource policy, and structured logs?
- Are migration and conversion one-shot jobs, with verified backup and restore and a tested rollback?
- For each selected mechanism (container, orchestration, cloud, reverse-proxy folders): is its configuration committed, declarative, parameterized, and consistent with the rules above?
- Was the production-like runtime actually exercised (build, start, migrate, health, smoke, backup and restore, rollback, teardown) where its engine is available?
- Is the operations guide executable against the shipped deployment?
