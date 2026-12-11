# MDE Operating Concepts

How the core MDE concepts work together while an application is engineered. The [Method](../method/README.md) is authoritative; this page explains how its parts fit.

The primary concepts are:

1. Meta-model
2. Architecture
3. Goal
4. Strategy
5. Targets and Features
6. Work
7. Verification, Audit, Review, and Evidence

They answer different questions and should remain separate.

## The areas of a project

A project's `mde.json` names its areas:

| Area | Holds | Owned by |
|---|---|---|
| **Specs** | durable application knowledge: Requirements, Architecture, Design | the application |
| **App** | the implementation, its tests, its sample data | the application |
| **Work** | the Goal, its Targets and how far each has come, status, questions, findings, reviews | the current work |
| **Evidence** | the proof: what `mde verify` measured and what a second agent audited | produced, never hand-written |
| **Method** | the project's own copy of the Method: Meta-model, Strategies, Targets, Features | the project, updated from MDE by `mde update` |

The Method is reusable engineering knowledge; the other areas are this application's. A project owns its copy of the Method, so it can make controls lighter or stronger without changing MDE.

## Meta-model — what knowledge must exist

The Meta-model defines the language and structure of application knowledge: the concept types MDE understands, where they belong, how they relate, and what a concept needs to be sufficiently defined.

For example, Requirements may contain a Domain, Capabilities, Entities, Use Cases, Business Rules (with their entities), and Roles. An Entity needs its purpose, attributes, relationships, operations, and rules; a Use Case its actors, trigger, preconditions, flow, and outcome.

The Meta-model answers:

> **What must we know and represent?**

It defines required structure **when a concept applies**. It does not mean every Goal creates every concept type: the Goal, existing knowledge, and Strategy decide what is relevant. Specs follow the [OKF profile](../method/metamodel/okf.md), and `mde verify` checks what a script can of it.

## Architecture — how the solution is structurally realized

Architecture holds the durable structural and technology decisions within which the application is designed and built: application style, backend and frontend technologies, persistence, layers and boundaries, integrations, deployment, dependency rules, and constraints.

```text
Architecture
├── Application style      Modular web application
├── Backend                NestJS
├── Frontend               React
├── Persistence            PostgreSQL, plain SQL
├── Boundaries             API, application, repository, UI layers
└── Constraints            dependency rules, repository pattern
```

Architecture answers:

> **Within what structural and technological constraints should the solution be realized?**

It belongs in Specs, as durable application knowledge. Its overview names the stack and the **Targets** the application needs (below). The architecture is judged as written: each decision resolved, traceable to a need, and consistent. Whether the code follows it is judged where the code is: on the server and the web UI.

## Goal — what outcome we are pursuing

A Goal describes the result the user wants now:

- Define and validate the insurance claims requirements.
- Add employee performance reviews.
- Build the first operational version of the HR application.

The Goal is outcome-oriented. It does not define methodology, prescribe documents, or select technology. It answers:

> **What result are we trying to achieve now?**

It is written in `work/goal.md`, in the user's words, with its Strategy. The Goal's result (Requirements, Design, Prototype or Build) and scope determine its Targets and stopping point; see the [Goal results](../method/targets/results.json).

## Strategy — how MDE orchestrates the work

Strategy is the orchestrator. It interprets the Goal in the light of the Meta-model, the Architecture, the current Specs and Work, and the user's instructions, and decides:

- which stages the work takes, and which it skips;
- how the Goal's applicable Targets are pursued within its result, scope and architecture;
- how rigorously, and when, the work is verified and audited;
- what controls and approvals apply.

The current Method supplies two Strategies:

- **Streamlined** (earlier Prototype) — explore requirements or show a prototype; whole-goal Evidence is optional.
- **Guided** — design or build in capabilities, with staged verification and selected independent audits. Releases are verified.

Both require the agent to verify its own work as written. The choice to pause at each step (`mde proceed`) or give standing approval for passing steps (`mde go`) is independent of Strategy. A unified Strategy with rigor dials is proposed, not implemented.

Strategy answers:

> **How should MDE pursue this Goal?**

Strategies belong to the Method; Work names the one in use.

## Targets and Features — what good output looks like

A **Target** is a kind of output and what it must satisfy: business requirements, architecture, application design, API, persistence, server, web UI, testing, documentation, and so on. Each has a stage, the Checks `mde verify` proves for it, the concerns an audit judges, and the rows of the Evidence it owns.

A **Feature** is a unit of reusable engineering knowledge: what the output must do, how it is verified, and what an audit should judge. Every Feature compiles into the Targets it affects. **Optional Features** (soft delete, audit trail, optimistic concurrency, …) are applied by name to the entities or operations that need them, in the requirements, and the design says how each is realized.

The Goal result and scope determine the applicable Targets, drawing on the architecture where needed; the Goal records them in [`work/targets.json`](../method/metamodel/work/progress/targets.md).

## Work — the execution record

Work records the pursuit of a Goal under its Strategy:

- `work/goal.md` — the Goal and its Strategy, in words;
- `work/targets.json` — the Goal's Targets, each with a record per scope of the work: `*` (the whole Goal), a capability (a **slice**), or one requirement. A record holds dates: `started` and `completed` (the AI, as the work begins and when it is done and passes), `verified` (`mde verify`), `audited` (the audit); or `delayed` (put off, with why) or `leftOut` (the Goal does not take the Target); and the user's waivers. The Goal's scope is in `work/goal.md`;
- `work/current/` — what is being done, its status, open questions, and findings;
- reviews and annotations from the Workbench.

Work answers:

> **What are we doing now, what has happened, and what remains?**

Work does not define methodology (the Strategy does) or durable application truth (the Specs do). The proof is Evidence, kept in `evidence/`, not in Work.

## Stages

Work moves through stages, taking only those the Goal needs:

```text
Requirements → Architecture → Design → App skeleton → Backend → Frontend → Testing → Docs → Release
```

One Goal goes from Requirements to Release, another starts at Design for an architecture change, a third touches only the Frontend. Within a stage, every Target's output is produced in a loop:

```text
generate → mde verify --current → fix → verify again … → completed
```

When the same failure remains after a fix, the AI stops and records a Finding for the user. A Target's work is marked `started` as it begins, and `completed` only when it is done and its verification passes. Moving to the next stage is the user's decision, and their approval of the stage before (`mde proceed`).

## Verification, Audit, Review, and Evidence

Three kinds of checking, kept apart:

- **Verification** — what a script settles. `mde verify` builds the application, runs its tests, checks the Specs and the code, and measures how much of the Specs is built and tested. Only the completed Targets are graded; those in progress are measured and shown, never counted against the verdict.
- **Audit** — what needs judgment: a second AI agent, one that did not do the work, judges each Target's concerns by reading the Specs and driving the running application (`mde audit`). A check met by its shape alone (a placeholder, a stub) is reported as fake.
- **Review** — what the user decides: feedback and approvals, at any time, in the Workbench (`mde review`).

**Evidence** is the result: one page (`evidence/README.md`, and the Workbench's Evidence dashboard) with the verdict, each Target's rows and Checks with their counts against what the Specs want, the audit's verdicts, and the open findings. An unexecuted check is never reported as passed; a waiver is always the user's.

## The commands

The commands are text the user types to the AI, in any agent:

| Command | Does |
|---|---|
| `mde proceed [what]` | start, continue, or move to the next stage |
| `mde go [goal]` | continue through passing steps until the Goal is reached or blocked |
| `mde verify` | verify by script and write Evidence; audit is a separate command |
| `mde audit` | a second agent judges the work |
| `mde review` | act on the user's reviews and annotations |
| `mde release` | prepare a release, with the user's go-ahead |
| `mde update` | update the project's Method to the installed MDE, merge, and bring the application in line with what changed |

## How the concepts work together

```text
                         GOAL
                  desired outcome
                         │
                         ▼
                     STRATEGY ─────────── which Targets, how rigorously
                 orchestrates work
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
      Meta-model     Architecture    Current State
      what must       how it may      Specs, App,
      be known        be realized     Work
          │              │              │
          └──────────────┼──────────────┘
                         ▼
          STAGES — generate → verify → fix, per Target
                         │
                         ▼
                Specs / App / Evidence
                         │
                         ▼
          WORK — targets.json (a record per Target and scope), status
```

> **Meta-model defines the knowledge. Architecture constrains the solution. Goal defines the outcome. Strategy orchestrates the approach. Targets say what good output is. Work records the execution. Evidence proves it.**

## Example

Consider the Goal *Add employee performance reviews*, under the Guided Strategy.

- **Requirements:** the Meta-model shows what is relevant: changes to Employee, a Performance Review entity with its rules, the review use cases, the roles. The AI writes them, runs `mde verify --target business-requirements`, fixes what it reports, and marks the Target completed.
- **Design** reads the Requirements and the Architecture; the Meta-model says which design concepts apply, the Architecture how they may be realized.
- **Backend** and **Frontend** build the slice; each capability is verified once its files are written.
- **The user** reviews at any time in the Workbench, and approves each stage with `mde proceed`.
- **When the user asks** (`mde verify`), the whole is verified and a second agent audits it; the Evidence shows the completed Targets graded, those in progress measured.
- **When the Goal looks achieved,** the AI says so and what shows it; the user decides.

## Ownership summary

| Concept | Owning area | Purpose |
|---|---|---|
| Meta-model | Method | defines knowledge concepts and their completeness |
| Architecture | Specs | defines structural and technology decisions, and the Targets |
| Goal | Work | defines the desired outcome |
| Strategy | Method | orchestrates how the Goal is pursued |
| Targets, Features | Method | say what good output is, and how it is checked |
| Work, Work Targets | Work | record the execution, and each Target's records |
| Evidence | Evidence | proves what was verified and audited |

Keeping these concepts separate lets MDE adapt without mixing application knowledge, methodology, intent, execution state, and proof.
