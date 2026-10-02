---
type: architecture
name: mdex-application
title: MDEX application
description: Default MDEX layering — technology-independent, capability-oriented, with a clear dependency direction from presentation through domain to persistence.
default: true
layers:
  - Application layer
  - Repository layer
  - Services
  - API
  - UI
---

# Application Architecture

Purpose: Provide durable, technology-independent architectural guidance for applications built on this framework.

Technology choices belong to project configuration and application-specific architecture decisions, not to this framework architecture guidance.

## 1. Architectural shape

### 1.1 Capability-oriented boundaries

Organize business-facing implementation around meaningful business capabilities or coherent vertical slices where practical. Capability boundaries should remain understandable from business specifications through external interfaces, UI, implementation, and tests.

Do not force capability isolation where a shared cross-cutting service is the clearer design.

### 1.2 Layering and dependency boundaries

Keep business/domain behavior distinct from transport, presentation, persistence, and infrastructure concerns.

A normal dependency direction is:

```text
presentation / transport
        ↓
application / use-case orchestration
        ↓
domain behavior
        ↓
persistence / integration boundaries
        ↓
infrastructure implementations
```

Exact technologies, protocols, folders, frameworks, and class names are project choices rather than architectural requirements.

Business validation is enforced by the authoritative application/domain path. Presentation layers may provide early validation but are not authoritative.

### 1.3 Cross-cutting concerns

Identity, authorization, validation, error handling, logging, transactions, observability, configuration, and security should be handled consistently rather than reinvented independently in each feature.

### 1.4 Architecture communication

Maintain an architecture overview. Diagrams are explanatory views of architecture, not a separate source of truth.

Every application maintains the mandatory diagram set defined in `mde/method/metamodel/architecture/README.md` and keeps it consistent as the application evolves.

## Topic documents

- Domain, application behavior, identity, and access control: `domain-and-access.md`
- API and external-interface architecture: `api.md`
- Persistence architecture: `persistence.md`
- UI architecture and design realization: `ui.md`
- Testing architecture: `testing.md`
- Deployment architecture: `deployment.md`
- Architecture validation: `validation.md`
- Governance: `governance.md`
- Observability and request identity: `observability-and-identity.md`

## Documentation architecture

Documentation should be generated or maintained from durable application knowledge where practical. Avoid parallel descriptions that drift independently.

User-facing help, interface documentation, operational documentation, and developer documentation must be updated when behavior or architecture changes materially affect their audience.

Documentation is not complete merely because a file exists; it must remain consistent with the application.

## Architecture evolution

Architecture guidance is not an implementation recipe. When an application needs a material architectural decision, persist that decision in the application's own architecture and configuration. Do not introduce technology choices into framework architecture merely because one project uses them.
