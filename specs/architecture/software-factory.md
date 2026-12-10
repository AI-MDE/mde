# MDE Software Factory — Conceptual Model

**Date:** 2026-12-09  
**Status:** Agreed conceptual positioning; implementation maturity varies.

## 1. Positioning

MDE is both a software factory and a platform for defining software factories.

There are two ways to use the platform:

- **Factory consumer:** uses the standard, ready-to-use factory with minimal customization to produce and evolve applications.
- **Factory architect:** defines or adapts a factory's engineering methodology, process workflows, architecture, reusable frameworks, standards, verification and governance.

The standard factory is an instance of the same configurable platform used by architects. These are two roles or modes of engagement, not two separate products.

## 2. Domain independence

A factory is domain-independent. The domain is an input to the factory, not a property of its engineering methodology.

| Concept | Responsibility |
|---|---|
| MDE platform | Enables architects to define, configure and improve factories |
| Software factory | Defines how applications are discovered, assembled, deployed and supported |
| Domain catalog | Supplies reusable business knowledge, models, processes, rules and integrations |
| Application | Combines domain knowledge and application-specific needs with the factory's engineering capabilities |

A standard or custom factory may serve any business domain within its technical capabilities. Domain-specific assets are loaded or selected from the catalog rather than embedded in the factory.

## 3. Four production capabilities

**Discover. Assemble. Deploy. Support.**

| Capability | Purpose | Typical activities |
|---|---|---|
| Discover | Understand and define the intended application | Business discovery, requirements, domain modeling, specification, exploration and executable prototyping |
| Assemble | Realize the application | Architecture, design, configuration, reusable runtime frameworks and components, custom development and integration |
| Deploy | Deliver the application | Release, provisioning, migration, environment configuration and delivery |
| Support | Sustain and improve the running application | Monitoring, incident management, operational support, maintenance and feedback |

These are capabilities, not a mandatory sequence of waterfall stages. They can be revisited and iterated according to the selected method. Integration is part of assembly, not a separate factory. Support includes monitoring rather than being limited to it.

## 4. Cross-cutting capabilities

These span all four production capabilities.

| Capability | Responsibility |
|---|---|
| Application Lifecycle Management (ALM) | Continuity of application goals, changes, versions, releases, traceability and history throughout its lifetime |
| Work management and orchestration | Planning, decomposition, assignments, dependencies, coordination, execution and escalation across human and AI participants |
| Verification | Testing, independent audit, human review and evidence against the intended outcome |
| Governance | Standards, policies, approvals, access controls and accountability |
| Measurement | Cost, productivity, quality and performance |

ALM is not an additional production stage. It is the continuous management perspective across discovery, assembly, deployment and support. Work management concerns the execution of engineering work; ALM concerns the continuity of the application itself.

## 5. Methodology

Methodology is the configurable engineering foundation for the entire factory. It defines the meta-model, strategies, engineering practices, workflows, targets, patterns and standards used to perform and govern the work.

The factory architect can customize these foundations and the cross-cutting controls while the factory consumer works with the configured defaults.

## 6. Big picture

```mermaid
flowchart TD
    B["Business intent and domain knowledge"] --> D
    subgraph F["Domain-independent software factory"]
        direction TB
        D["Discover"] --> A["Assemble"]
        A --> P["Deploy"]
        P --> S["Support"]
        S -. "Continuous feedback" .-> D
        C["Cross-cutting: ALM, work management, verification, governance, measurement"]
        C -.- D
        C -.- A
        C -.- P
        C -.- S
        M["Configurable methodology"]
        M --- C
    end
    P --> O["Working application"]
    S -.-> O
```

## 7. Relationship to MDE assets

The existing Method, Specs, Work, App and Evidence areas provide the foundation. The Workbench offers a common interface for visibility, review and control. Reusable runtime frameworks, the catalog and application discovery contracts support assembly and integration.

Workflow execution and external engineering infrastructure can provide orchestration, deployment and operational services. These are architectural directions, not assertions that every capability has already been implemented or validated in production.

The factory should reduce how much application-specific software must be engineered, while preserving business intent, human judgment, verification and accountability.

## 8. Design principles

- Keep business knowledge separate from engineering methodology.
- Provide a simple, preconfigured experience for consumers.
- Enable architects to redefine and improve the method without creating a separate factory platform.
- Prefer reusable frameworks, components and configuration to repeated code generation where appropriate.
- Preserve continuity across successive goals, changes and releases.
- Treat verification, work orchestration and governance as cross-cutting rather than individual production stages.
- Close the feedback loop from support into discovery and assembly.
