# MDE Product Summary

## MDE in a nutshell

MDE (Method-Driven Engineering) is an open-source, AI-assisted software engineering environment for building, integrating, evolving and supporting applications. It combines reusable engineering knowledge, structured business specifications and reusable software components to produce working, verified applications.

**The objective of the Software Factory is not to generate more software. It is to engineer better software.** People concentrate on what the business needs and make consequential decisions. AI carries out the engineering work, guided by the Method.

### Positioning: closing the gap between intent and implementation

Conventional chat-to-code development leaves a large translation gap between a person's informal description of the business and the code that implements it. AI must interpret the conversation, resolve requirements, make design decisions, generate implementation and verify the result. These activities are necessary, but their intermediate knowledge may remain implicit or scattered.

MDE narrows that gap from both directions:

- **From the top — structure the WHAT.** AI converts informal business conversations into explicit, human-understandable specifications: capabilities, entities, relationships, use cases, rules and roles. People can inspect, correct and evolve this knowledge without reading implementation code.
- **From the bottom — raise the HOW.** Reusable, engineered and tested components encapsulate technical complexity and operational capabilities. With MDEX, application designs drive the runtime and the standard dynamic pages; OWF supplies workflow capabilities when needed.
- **In the middle — AI composes the application.** The remaining engineering work is primarily design, configuration, composition, integration and the implementation of genuinely application-specific functionality. The Method guides that work and establishes its deliverables and quality gates; the Workbench makes the specifications, decisions, progress and results visible.

```mermaid
flowchart LR
    subgraph Conventional["Conventional chat-to-code"]
        direction TB
        H1["Human: informal conversation"] --> T1["AI: interpret intent"]
        T1 --> T2["Translate into requirements and design"]
        T2 --> T3["Generate implementation"]
        T3 --> T4["Correct and test"]
        T4 --> K1["Application code"]
    end
    subgraph MDE["MDE: narrow the translation gap"]
        direction TB
        H2["Human: informal conversation"] --> S["Structured business specifications"]
        S --> C["AI: design, configure, compose and integrate"]
        C <-- R["Reusable, tested capabilities"]
        R <-- K2["Encapsulated implementation code"]
    end
```

The diagram represents levels of abstraction, not elapsed time or a mandatory engineering sequence. The Method and Workbench support the top-down path; reusable runtime, UI and workflow components support the bottom-up path. Neither replaces architectural judgment or the need to write new code when a capability is missing.

The analogy is the integrated circuit: engineers build increasingly sophisticated systems by combining previously engineered components rather than repeatedly assembling individual transistors. AI makes both the engineering of reusable capabilities and their intelligent composition more accessible.

**MDE does not merely accelerate the translation from intent to code. It reduces how much translation and new code are needed.**

### Five cooperating components

| Component | Primary responsibility | Source |
|---|---|---|
| A — Method | Guides AI: deliverables, methodology, templates and quality gates. | [Method](../method/README.md) |
| B — Workbench | Human interface: explore, monitor, direct, review and collaborate. | [Workbench](workbench.md) |
| C — Runtime | Executes application designs: entities, relationships, rules, authorization, transactions, persistence, APIs and events. | [MDEX runtime](https://github.com/AI-MDE/mdex/tree/main/packages/runtime) |
| D — UI framework | Renders model-driven application pages, layouts, panels and controls; supports extensions. | [MDEX pages](https://github.com/AI-MDE/mdex/tree/main/packages/pages) |
| E — Workflow engine (OWF) | Executes business processes and manages work, cases and tasks; independent and selected when needed. | [Omni Workflow](https://omniworkflow.com/) |

```mermaid
flowchart TD
    H[Human: intent and decisions] <--> W[B: Workbench]
    H <--> AI[AI agent]
    M[A: Method] --> AI
    AI --> S[Project repository: Specs / App / Work / Evidence]
    S <--> W
    W <--> P[Plugins and integration contracts]
    P <--> R[C: Runtime]
    P <--> U[D: UI framework]
    P -. optional .-> O[E: OWF workflow engine]
    S --> R
    R <--> U
    R -. optional integration .-> O
```

CLI and verification tools support these components. Authentication and help are reusable MDEX packages; domain knowledge and industry patterns inform business specifications.

This is a conceptual map, not a deployment topology. The Workbench is not required to run a delivered application. Its generic core remains independent of Method-specific plugins. The Method supports other architectures and stacks; MDEX and OWF are not mandatory. See [Workbench architecture](../specs/architecture/workbench.md) and the [MDEX roadmap](https://github.com/AI-MDE/mdex/blob/main/docs/roadmap.md).

### A — Method: guides AI

The Method guides AI through software engineering. It provides the methodology, defines the deliverables, supplies reusable templates for architectures and technology stacks, and establishes the quality gates of the Software Factory.

| Responsibility | What the Method provides |
|---|---|
| **Deliverables** | Guides AI in producing specifications, code, documentation and tests. |
| **Methodology** | Engineering activities, Strategies, guidance and rules. |
| **Templates** | Reusable templates for application architectures, technology stacks and engineering artifacts. |
| **Quality gates** | Completeness, automated verification, independent AI audit and human review, as applicable. |

```mermaid
flowchart TD
    M[Method: engineering knowledge for AI]
    M --> D["Deliverables: specifications, code, documentation, tests"]
    M --> P["Methodology: activities, Strategies, guidance, rules"]
    M --> T["Templates: architectures, technology stacks, artifacts"]
    M --> Q["Quality gates: complete? verified? audited? reviewed?"]
    D --> A[AI agent applies the Method to the Goal]
    P --> A
    T --> A
    Q --> A
```

The Meta-model, Strategies, Targets and Features are the mechanisms that implement these responsibilities. See the [Method overview](../method/README.md#the-method-in-a-nutshell) and [Operating Concepts](operating-concepts.md).

The Goal determines the applicable deliverables; the Strategy determines how the work proceeds and which quality gates apply. Completeness, verification, audit and review are distinct judgments, not a compulsory linear sequence for every artifact. The agent verifies each piece as written; independent audit and human approval apply according to the Goal and Strategy. Only the verification tool writes the Evidence Package; unrun checks are never reported as passed.

### B — Workbench: assists people

The Workbench is the human interface to the Software Factory.

| Responsibility | Purpose |
|---|---|
| **Explore** | View the project repository and its artifacts: specifications, models, code, documentation, tests and Evidence. |
| **Monitor** | Monitor the Goal, work progress, status and quality gates; understand where the work stands. |
| **Direct** | Instruct and guide AI, make decisions and determine the next action. |
| **Review** | Review outputs, try the running application, inspect Evidence and provide feedback. |
| **Collaborate** | Communicate with the team and AI through shared project artifacts, reviews, annotations and available messaging integrations. |

```mermaid
flowchart TD
    W[Workbench: human interface]
    W --> E[Explore: repository and artifacts]
    W --> M[Monitor: Goal, progress, status]
    W --> D[Direct: instruct and guide AI]
    W --> R[Review: outputs and Evidence]
    W --> C[Collaborate: team and AI]
```

The Workbench operates on the same project artifacts as the AI. It provides exploration, review, history, impact analysis and governance, and access to a live prototype or application. It enhances the framework rather than owning its Method; the user can also work through an AI agent, CLI and existing development tools. Collaboration features vary by enabled component and integration. See the [Workbench guide](workbench.md).

The existing [Status contract](../method/metamodel/work/progress/status.md) records Stage, Approved, Progress and Next. The proposed unified architect dashboard makes **Goal, Status and Next Action** prominent, answering what we are trying to achieve, where we stand and what the architect should do now. This is a design direction, not yet a shipped feature.

### C, D and E — reusable application components

Prefer reusable, tested components over repeatedly generating equivalent code. AI maintains the design and writes specialized code only where the chosen framework lacks a capability. The MDEX Runtime executes the design as written; the UI framework renders standard application pages dynamically rather than requiring the agent to generate them individually; OWF handles business processes when needed. A gap in the design is reported rather than hidden by invented business semantics. See [Framework first](../specs/architecture/framework-first.md).

## Value

MDE gives AI-assisted development durable engineering context above the code and reusable capabilities beneath the application design. It helps teams preserve business understanding, connect intent to implementation, assess change impact, make architectural decisions visible and verify results. This reduces dependence on isolated conversations, individual memory, tickets and source-code archaeology, as well as repeated implementation of equivalent functionality. The objective is coherent, explainable, repeatable, reviewable engineering without sacrificing AI's speed and flexibility.

## Three ways of working with MDE

- **Set up:** AI establishes the project context, recommends defaults and configures the Method and rigor.
- **Use:** people and AI pursue an engineering Goal, whether building, integrating, enhancing or maintaining an application. People direct intent and review consequential decisions.
- **Extend:** teams adapt Strategies, Targets, Features, architecture guidance, stack templates and domain patterns to teach AI how their organization engineers software.

## Adjustable rigor

The Goal names the desired result: Requirements, Design, Prototype or Build. Its result and scope determine applicable Targets and where work stops.

The current Method supplies [Streamlined](../method/strategy/prototype.md) (earlier Prototype, with optional whole-goal Evidence) and [Guided](../method/strategy/guided.md) (staged verification and selected independent audits). Both require the agent to verify its own work as written. `mde proceed` pauses at each step; `mde go` supplies standing approval for passing steps, but not waivers, release decisions or other consequential choices.

A project owns its editable Method. A unified Strategy with configurable rigor dials is [proposed](../specs/design/method/goals-and-strategy.md), not yet implemented.

## Proof, not claims

Quality gates produce reviewable results: for example, a report stating which operations and use cases were actually tested, which checks passed, which failed, and which have not run. Verification is automated, audit is independent AI judgment, and review is human judgment. Completeness is evaluated against applicable required outputs. A reviewer can inspect the underlying Evidence rather than relying on an agent's assertion that work is done.

The framework-first philosophy also applies to testing: prove reusable components at the component level, then concentrate application verification on business rules, use cases, authorization choices, configuration, integrations and custom functionality. Standard dynamic pages need application-specific integration and smoke checks, not repeated tests of every generic control. Reuse of component-level evidence is a direction for the Method, subject to the exact component version, tested contract and supported configuration; it does not waive current applicable quality gates or remove the need to verify the assembled application.

## Adaptive by design

The knowledge base evolves with the application and the team's understanding. When recurring behavior or constraints suggest that the Method no longer fits, AI should propose adaptations, explain why, and obtain agreement on consequential changes to architecture, governance, verification or working practice.

```text
Work -> Learn -> Suggest Adaptation -> Confirm -> Improve the Method -> Continue
```
