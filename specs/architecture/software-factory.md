# MDE Software Factory — Conceptual Model

**Date:** 2026-12-09  
**Last revised:** 2026-12-13  
**Status:** Agreed conceptual direction; initialization, agent interaction and factory improvement mechanisms are design directions whose implementation maturity varies.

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

The Method is the configurable engineering foundation of the factory. It guides AI in producing specifications, code, documentation and tests; provides engineering activities, strategies, architecture and technology-stack templates, and defines applicable quality gates.

The **engineering Method** and the **project workflow** are distinct. The Method guides how engineering deliverables are produced and validated. The user determines how work is organized: priorities, sequencing, assignments, collaboration, reviews, approvals, autonomy and releases. MDE does not impose a project management methodology. It can provide suggested processes and configurable defaults without mandating a universal workflow.

The factory architect can customize the engineering foundation and cross-cutting controls; the factory consumer can use the configured defaults. Workbench provides the interface for managing the work. External task, communication and source-control tools may be integrated; formal orchestration through OWF is optional.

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

## 7. Operating model: configure, operate, improve

The operating model describes how people and AI establish, use and continuously improve a software factory. It complements the four production capabilities rather than replacing them.

| Parameter | Purpose | Responsibility |
|---|---|---|
| Goal | What the project intends to achieve | User, assisted by AI |
| Strategy | How to achieve the goal, including requirements discovery, delivery and rigor | User, assisted by AI |
| Process / workflow | How engineering work proceeds, including decisions, assignments and approvals | User and team |
| Architecture | The application architecture appropriate to the requirements | User and architect, assisted by AI |
| Technology stack | Compatible technical implementation choices | User and architect, assisted by AI |
| Method | Engineering guidance, deliverables, templates and quality gates | MDE, adapted by the factory architect |
| Workspace | Persistent project artifacts, tasks, repositories, resources and environments | Project team, managed through Workbench |

### 7.1 Configure the factory

When starting a new project or introducing MDE to an existing project, the user invokes an AI agent and asks MDE and Workbench to take over. Taking over means establishing the engineering environment and interaction loop, not transferring control of the project to the agent.

The agent opens or initializes Workbench, examines available project context, and helps the user define the factory parameters before undertaking implementation.

1. **Identify the goal.** Establish the business outcome and scope, and whether the project is greenfield development, enhancement of an existing application (brownfield), or integration. Determine the intended engineering result (requirements, design, prototype or build) as applicable.
2. **Define the strategy.** Determine how to achieve the goal, including the requirements approach: work from an existing detailed requirements document, start with a brief and progressively discover the requirements, or conduct a detailed interview. Discuss prototyping, incremental delivery, rigor and the degree of agent autonomy. Recommend options using the available Method strategies.
3. **Establish the process.** Starting from the requirements, help the user decide how work will proceed, including relevant engineering activities, sequencing, review and approval points. The process is user-directed, not an imposed MDE lifecycle.
4. **Select the architecture.** Understand requirements and constraints sufficiently to evaluate the available architecture approaches in the project's Method folder. Explain alternatives, suitability and trade-offs, and help the user select an approach.
5. **Select the technology stack.** Evaluate the stack templates offered in the Method folder against the selected architecture, requirements and constraints. Help the user select compatible technologies. If no suitable option exists, identify the gap and propose an extension rather than inventing an available template.
6. **Record the configuration.** Persist the agreed goal, strategy, rigor, workflow, architecture and stack, including unresolved decisions, applicable quality gates and approval boundaries, in the project workspace. Present the configuration and outstanding work in Workbench.

These are decisions to establish, not rigid sequential steps; requirements discovery and selections may be revisited. Existing project decisions should be reused when resuming work. Consequential changes require user agreement.

**Rigor** determines the depth of specifications, documentation, tests, traceability, verification, independent audit and human review appropriate to the goal. An exploratory prototype may require less rigor than a production application. The agent should use the actual Method options and distinguish existing strategy capabilities from proposed configurable rigor levels; reduced rigor does not authorize claiming that unrun checks passed.

See [Goals and Strategy](../design/method/goals-and-strategy.md) and the [Method](../../method/README.md). The configuration should build on existing Method and Work contracts rather than introduce duplicate authoritative records.

### 7.2 Operate the factory — the user-directed AI Engineering Loop

Once Workbench is initialized, the user interacts with the agent primarily through Workbench. Workbench is the management and interaction environment; MDE guides the engineering work; the AI agent executes within agreed authority.

```mermaid
flowchart TD
    START["User invokes agent: MDE / Workbench, take over"] --> INIT["Agent opens Workbench and loads project context"]
    INIT --> CONF["Establish or resume factory configuration"]
    CONF --> USER["User explores status, pending work and decisions"]
    USER --> WB["Workbench conveys instructions and priorities"]
    WB --> AI["AI agent performs work guided by the Method"]
    METHOD["Method: guidance, templates, quality gates"] --> AI
    AI --> STATE["Update artifacts, tasks, decisions, status and evidence"]
    STATE --> VIEW["Workbench presents results, blockers and next actions"]
    VIEW --> USER
```

The agent receives instructions, examines the project context, performs the requested engineering work, verifies applicable deliverables, and updates the persistent workspace with what was accomplished, what remains, what is blocked and what decisions are needed. Workbench presents the updated state and results so the user can review, direct further work or delegate within agreed limits.

The user determines the next action or authorizes the agent to select subsequent actions within an agreed scope. The same loop accommodates one task at a time, parallel agents and delegated execution. Reviews, approvals, merges and releases follow the project workflow and authorization policy.

Workbench enables people to **Explore, Monitor, Direct, Review and Collaborate**. The interaction can include conversation, structured commands, task selection and artifact reviews. Workbench is not the mandatory execution engine for the application or for every engineering activity.

Project state belongs in the persistent workspace, not exclusively in an AI conversation. Specifications, application artifacts, tasks, decisions, progress and evidence should survive session changes and agent replacement. A workspace manifest may describe repositories, branches, worktrees, resources, environments and project-specific operating rules. Where multiple agents operate concurrently, work ownership, isolation and integration controls should be defined by the project.

The agent bootstrap, command/result exchange, state synchronization and authorization mechanisms must be formalized as implementation contracts. The conceptual loop does not assert that every transport or automation is already implemented.

### 7.3 Evaluate and improve the factory

Periodically, or when recurring issues warrant it, the agent helps the user review the effectiveness of the factory itself. This is distinct from reviewing the software or an individual engineering deliverable.

| Review area | Questions and evidence |
|---|---|
| Goal and strategy | Are intended outcomes being achieved? Are requirements discovered effectively? |
| Rigor and quality | Are defects detected early? Is verification proportionate and effective? |
| Architecture and stack | Are the selected approaches meeting project needs? |
| Method | Do guidance, templates and gates produce useful and reliable deliverables? |
| Workflow and Workbench | Where are delays, repeated work, handoffs or missing capabilities? |
| Productivity and cost | What rework, time, computing or token costs could be reduced? |
| Autonomy | Which interventions are valuable, and which could safely be delegated? |

Use available evidence from completed tasks, tests, reviews, decisions, operational feedback and measurements; distinguish observed facts from hypotheses and missing data. Identify recurring problems and root causes, propose improvements, obtain the appropriate approval, implement agreed changes and review their subsequent effectiveness. Record decisions and outcomes in the workspace.

Improvements have two scopes:

- **Project-level:** adapt the project's strategy, rigor, workflow, agent instructions, configuration or local Method.
- **Shared MDE-level:** propose improvements to reusable engineering guidance, architecture and stack templates, quality gates and Workbench capabilities. Shared changes require the appropriate maintainers' review before adoption.

The agent may recommend improvements but must not silently weaken quality gates, broaden its own permissions or change the governing Method. The user determines review cadence and authority; a review can also occur on demand.

```mermaid
flowchart TD
    CONFIG["Configure factory"] --> OPERATE["Operate: continuous AI Engineering Loop"]
    OPERATE --> REVIEW["Periodically evaluate factory effectiveness"]
    REVIEW --> PROPOSE["Identify causes and propose improvements"]
    PROPOSE --> APPROVE["User reviews and agrees changes"]
    APPROVE --> APPLY["Apply project improvements or propose shared Method changes"]
    APPLY --> OPERATE
    APPLY -. "Revisit parameters when needed" .-> CONFIG
    REVIEW -. "No change required" .-> OPERATE
```

The two loops are complementary: the engineering loop improves the application; the factory improvement loop improves the way applications are engineered. Both remain user-directed.

## 8. Relationship to MDE assets

The existing Method, Specs, Work, App and Evidence areas provide the foundation. The Workbench offers a common interface for visibility, review and control. Reusable runtime frameworks, the catalog and application discovery contracts support assembly and integration.

Workflow execution and external engineering infrastructure can provide orchestration, deployment and operational services. These are architectural directions, not assertions that every capability has already been implemented or validated in production.

The factory should reduce how much application-specific software must be engineered, while preserving business intent, human judgment, verification and accountability.

## 9. Design principles

- Keep business knowledge separate from engineering methodology.
- Provide a simple, preconfigured experience for consumers.
- Enable architects to redefine and improve the method without creating a separate factory platform.
- Prefer reusable frameworks, components and configuration to repeated code generation where appropriate.
- Preserve continuity across successive goals, changes and releases.
- Treat verification, work orchestration and governance as cross-cutting rather than individual production stages.
- Close the feedback loop from support into discovery and assembly.
- Keep the engineering Method distinct from the user-directed project workflow.
- Preserve project state independently of individual agent sessions.
- Configure, operate and periodically improve the factory; keep consequential decisions under user control.
