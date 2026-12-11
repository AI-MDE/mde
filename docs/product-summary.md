# MDE Product Summary

MDE is an **AI-facilitated software engineering framework** for building, integrating, enhancing, and supporting software systems.

MDE provides a shared knowledge structure, engineering methods, strategies, workflows, and verification guidance that help people and AI work together with greater continuity, understanding, and engineering discipline.

The user works primarily with an AI agent, but MDE is not invisible. Teams need to understand the basic MDE model, how project knowledge is organized, how work is structured, and how the AI uses the framework. The AI handles much of the mechanics of applying the method, while people provide intent, judgment, correction, and important decisions.

> **The team understands and directs the framework. The AI helps apply it.**

## MDE in a nutshell

MDE (Method-Driven Engineering) is an open-source, AI-assisted software engineering environment that turns business knowledge into working, verified applications through structured specifications, reusable engineering guidance and reusable software components. Humans concentrate on what the business needs and consequential decisions; AI applies the Method and performs the engineering work.

### Five cooperating components

| Component | Responsibility | Source |
|---|---|---|
| A — Method | Guides AI: what to produce, how to produce it, how to establish quality and how to proceed. | [Method](../method/README.md) |
| B — Workbench | Helps people navigate knowledge, inspect the application, review Evidence and steer the current Goal. | [Workbench](workbench.md) |
| C — Runtime | Executes application designs: entities, relationships, rules, authorization, transactions, persistence, APIs and events. | [MDEX runtime](https://github.com/AI-MDE/mdex/tree/main/packages/runtime) |
| D — UI framework | Renders model-driven pages, layouts, panels and controls; supports extensions. | [MDEX pages](https://github.com/AI-MDE/mdex/tree/main/packages/pages) |
| E — Workflow engine (OWF) | Executes business processes and manages work, cases and tasks; independent and selected when needed. | [Omni Workflow](https://omniworkflow.com/) |

CLI and verification tools support these components. Authentication and help are reusable MDEX packages. Domain knowledge and industry patterns inform the business specifications.

```mermaid
flowchart TD
    H[Human: intent and decisions] <--> W[Workbench]
    H <--> AI[AI agent]
    M[Method] --> AI
    AI --> S[Project Specs / App / Work]
    S <--> W
    W <--> P[Plugins and integration contracts]
    P <--> R[Runtime]
    P <--> U[UI framework]
    P -. optional .-> O[OWF workflow engine]
    S --> R
    R <--> U
    R -. optional integration .-> O
    S --> V[Verification and independent audit]
    V --> E[Evidence]
    E --> W
```

This conceptual map does not prescribe a deployment topology. The Workbench is a development-time companion, not a required dependency of a delivered application. Its generic core remains independent of Method-specific plugins. The Method can guide other architectures and stacks without MDEX. OWF is not mandatory for every application. See [Workbench architecture](../specs/architecture/workbench.md) and the [MDEX roadmap](https://github.com/AI-MDE/mdex/blob/main/docs/roadmap.md).

### The Method: the presentation view

```mermaid
flowchart TD
    M[Method: reusable engineering knowledge]
    M --> P["What to produce: Specs, code, docs, tests"]
    M --> H["How: schemas, templates, architecture, stacks, Features"]
    M --> Q["Quality: complete? verified? audited? reviewed?"]
    M --> S["Strategy: how to proceed and when to stop"]
    P --> A[AI agent applies the Method to the Goal]
    H --> A
    Q --> A
    S --> A
```

The diagram explains the Method by responsibility, not by its directory structure. The [Method overview](../method/README.md#the-method-in-a-nutshell) maps these responsibilities to the existing concepts and contracts. Completeness, verification, audit and review remain distinct judgments, with applicable gates set by the selected Strategy.

### Framework first

Prefer reusable, tested components over repeatedly generating equivalent application code. AI maintains the design and writes specialized code only where the chosen framework lacks a capability. The runtime follows the design as written rather than inventing business semantics to cover gaps. See [Framework first](../specs/architecture/framework-first.md).

### The architect's next action

The existing [Status contract](../method/metamodel/work/progress/status.md) records Stage, Approved, Progress and Next in `work/current/status.md`. The agent recommends what to do next and why. The proposed unified architect dashboard would make Goal, Status and Next Action prominent; it is not yet a shipped feature.

## Value

MDE gives AI-assisted software development a durable engineering context around the code.

It helps a team preserve and evolve its understanding of the application, connect intent to implementation, understand the impact of change, make architecture and engineering decisions visible, apply appropriate methods and standards, and verify that work satisfies its intended purpose.

This reduces dependence on isolated conversations, individual memory, tickets, and source-code archaeology. It gives developers, reviewers, architects, team leads, and AI agents a shared basis for understanding what the system does, what is changing, why it is changing, what else may be affected, and how the result was verified.

The objective is AI-assisted engineering that is more coherent, explainable, repeatable, reviewable, and governable without giving up the speed and flexibility of AI-assisted development.

## Three ways of working with MDE

MDE supports progressively deeper engagement with the framework.

### Set up

The user can ask the AI to set up MDE for a project. MDE provides setup instructions that allow the AI to establish the framework, understand the project context, recommend suitable defaults, and configure an appropriate level of rigor.

### Use

This is the normal mode. The user works with the AI toward an engineering objective such as building a new application, integrating systems, enhancing an application, or supporting and maintaining an existing application.

MDE provides the AI with instructions and reusable methods for approaching that work. The user remains aware of the knowledge base and work structure, guides intent, reviews important knowledge and decisions, and remains in control.

### Extend

Advanced teams can extend MDE itself for different organizations, applications, technologies, targets, and ways of working. They can add or adapt strategies, workflows and their verification targets, standards, architecture guidance, domain patterns, and other reusable methods.

This allows an organization to progressively teach its AI agents how that organization wants software engineering to be performed.

## Adjustable rigor

The Goal names the desired result: Requirements, Design, Prototype or Build. Its result and scope determine the applicable Targets and where the work stops.

The current Method supplies [Streamlined](../method/strategy/prototype.md) (earlier Prototype, with optional whole-goal Evidence) and [Guided](../method/strategy/guided.md) (staged verification and selected independent audits). Both require the agent to verify its own work as written. `mde proceed` pauses at each step; `mde go` supplies standing approval for passing steps, but not waivers, release decisions or other consequential choices.

A project owns its editable Method. A unified Strategy with configurable rigor dials is [proposed](../specs/design/method/goals-and-strategy.md), not yet implemented.

## Proof, not claims

Whatever the Strategy, MDE separates three kinds of checking:

- **Verify** — what MDE does by script: `mde verify` checks applicable Targets and records results; build Goals include implementation and test coverage, while requirements-only Goals need no build.
- **Audit** — what a second AI agent, one that did not build the work, judges: the concerns no script can settle.
- **Review** — what people decide: their feedback and approvals, in the Workbench.

The result is a statement a reviewer can check, such as "87 of 87 operations tested, 15 of 15 use cases", rather than an assurance that the work is done.

## Adaptive by design

MDE is not only configurable; it is adaptive.

The knowledge base evolves as the application and the team's understanding of it evolve. The methods can also evolve as the AI observes how the team actually works.

If the AI notices recurring behavior, preferences, constraints, or changes in working style that indicate the current strategy, workflow, verification level, or other method guidance no longer fits well, it should suggest an adaptation.

Meaningful method changes are proposed rather than silently imposed. The AI explains the reason for the proposed adjustment and obtains agreement when the change materially affects the way the team works, governance, verification, architecture, or standards.

This creates a continuing learning cycle:

```text
Work -> Learn -> Suggest Adaptation -> Confirm -> Improve the Method -> Continue
```

MDE therefore learns at multiple levels: the application, the way the team works, and the reusable framework itself.

## Human, AI, and MDE

The relationship can be summarized as:

> **Human — provides intent, understanding, judgment, correction, and important decisions.**  
> **AI — facilitates and performs much of the engineering work.**  
> **MDE — provides the shared knowledge structure, methods, and engineering guidance.**

MDE does not attempt to make engineering methodology disappear. It makes the method AI-facilitated, adaptable, and easier to apply consistently.

## The Workbench

The [MDE Workbench](workbench.md) is the visual companion to the framework. A team can do its engineering through its AI agent, commands, repository, and existing development environment; the Workbench provides a richer way to navigate and understand the same knowledge and work, useful particularly for exploration, review, impact understanding, history, and governance.

It shows the Evidence as a dashboard, item by item, each with its count and its report. It is also where an application runs before it is built: a prototype runs on the MDE runtime in the Workbench, against sample data, and its generated pages start from the Workbench's App view.

The Workbench enhances the framework; it does not own it.

## Core positioning

MDE helps AI agents become better software engineering partners while keeping people engaged with the engineering model and in control of consequential decisions.

The team learns the framework. The AI helps operate it. The framework adapts as both the application and the team's way of working evolve.
