# MDE Operating Concepts

This document defines how the core MDE concepts work together during application engineering.

The five primary concepts are:

1. Meta-model
2. Architecture
3. Goal
4. Strategy
5. Work

They answer different questions and should remain separate.

## Meta-model — what knowledge must exist

The Meta-model defines the language and structure of application knowledge.

It identifies the concept types MDE understands, where they belong, how they relate, and what information is required for a concept to be sufficiently defined.

For example, the Requirements area may contain concepts such as:

- Domain
- Entity
- Use Case
- Business Rule
- Role

A concept definition can specify the information required when that concept is applicable. An Entity may require purpose, attributes, relationships, operations, and applicable rules. A Use Case may require actors, trigger, preconditions, flows, and outcomes.

The Meta-model therefore answers:

> **What must we know and represent?**

The Meta-model defines required structure **when a concept is applicable**. It does not mean that every Goal must create every concept type.

The Goal, existing knowledge, current state, and Strategy determine which concepts are relevant to the work being performed.

## Architecture — how the solution is structurally realized

Architecture defines the durable structural and technology decisions within which the application is designed and built.

Architecture can define:

- application style and major structural pattern;
- backend and frontend technologies;
- persistence approach;
- application layers and boundaries;
- integration mechanisms;
- deployment shape;
- dependency rules;
- architectural constraints and principles.

For example:

```text
Architecture
├── Application style
│   └── Modular web application
├── Backend
│   └── NestJS
├── Frontend
│   └── React + Carbon
├── Persistence
│   └── PostgreSQL
├── Boundaries
│   ├── Application layer
│   ├── Repository layer
│   ├── API layer
│   └── UI layer
└── Constraints
    ├── Repository pattern
    ├── Plain SQL
    └── Dependency rules
```

Architecture therefore answers:

> **Within what structural and technological constraints should the solution be realized?**

Architecture belongs in Specs because it is durable application knowledge.

## Goal — what outcome we are pursuing

A Goal describes the result the user currently wants to achieve.

Examples:

- Define and validate the insurance claims requirements.
- Add employee performance reviews.
- Build the first operational version of the HR application.
- Prepare the application for production release.

The Goal should be outcome-oriented. It does not define methodology, prescribe documents, or select technology.

A Goal therefore answers:

> **What result are we trying to achieve now?**

The current Goal is recorded in Work, normally in `work/goal.md`.

## Strategy — how MDE orchestrates the work

Strategy is the orchestrator of work.

It interprets the Goal in the context of the Meta-model, Architecture, current Specs, current Work state, and user instructions.

A Strategy determines how MDE should pursue the Goal. It may define:

- which Activities are appropriate;
- prerequisites before an Activity;
- how information should be elicited or analyzed;
- how relevant Meta-model concepts should be produced or updated;
- how Architecture constrains design and implementation;
- required reviews, controls, gates, or evidence;
- completion conditions;
- what to do when information is missing or conflicting.

For example, a Requirements activity may instruct MDE to:

1. inspect existing Requirements;
2. use the Meta-model to determine relevant missing or incomplete knowledge;
3. elicit information from the user, existing systems, documents, patterns, or other available sources;
4. analyze and reconcile that information;
5. create or update the applicable Requirements concepts;
6. validate them against the Meta-model;
7. surface unresolved material questions.

A Design activity may instruct MDE to:

1. inspect Requirements and Architecture;
2. use the Meta-model to determine which Design concepts are applicable;
3. derive the design within architectural constraints;
4. obtain user decisions where necessary;
5. create or update the required Design knowledge;
6. validate completeness and consistency.

The Strategy should generally avoid hard-coding a fixed list of document filenames when the Meta-model already defines the applicable concepts. This lets the Meta-model evolve without requiring every Strategy to be rewritten.

Strategy therefore answers:

> **How should MDE pursue this Goal?**

Strategies belong to Method. Work selects and references a Strategy; it does not maintain an authoritative copy of it.

## Work — the execution record

Work records the actual pursuit of a Goal under the selected Strategy.

It contains current execution context such as:

- the current Goal;
- the selected Strategy reference;
- the current stage and its status (passed, failed, or blocked on a question), with the recommended next step;
- progress;
- pending questions;
- findings;
- reviews;
- execution history.

Evidence, the proof of the built application, is kept in `evidence/`, not in Work.

Work therefore answers:

> **What are we doing now, what has happened, and what remains?**

Work does not define reusable methodology. That belongs to Strategy.

Work does not define durable application truth. That belongs to Specs.

## Activities

Activities are the units of engineering work performed while pursuing a Goal.

Examples include:

- Requirements analysis
- Architecture analysis
- Design
- Build
- Verification (by script) and audit (by a second agent)
- Review (by the user)

Work moves through a default sequence of stages:

```text
Requirements → Architecture → Design → App skeleton and tooling → Backend → Frontend → Testing → Docs
```

The AI takes the stages the Goal needs and skips the rest: one Goal may go from Requirements to Docs, another start at Design for an architecture change, a third only touch the Frontend. Each stage reads Work, Specs, and App, produces Specs or App guided by its Targets, records the work, and reports its status. When verification runs (`mde verify`, then an audit by a second agent), a failure gets one fix and is then reported. Moving to the next stage is the user's decision.

The Strategies differ mainly in when verification happens: delayed (Prototype, Guided) or immediate, at the end of every stage (Controlled). Review is the user's feedback and decisions at any time, not a stage. See [Goals, Work, and Strategies](goals-and-strategies.md).

## How the concepts work together

The operating relationship is:

```text
                         GOAL
                  desired outcome
                         │
                         ▼
                     STRATEGY
                 orchestrates work
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
      Meta-model     Architecture    Current State
      what must       how it may      what already
      be known        be realized     exists
          │              │              │
          └──────────────┼──────────────┘
                         ▼
                     ACTIVITIES
                         │
                         ▼
                      RESULTS
              Specs / App / Evidence
                         │
                         ▼
                        WORK
              records execution/history
```

Another useful way to state the model is:

> **Meta-model defines the knowledge. Architecture constrains the solution. Goal defines the outcome. Strategy orchestrates the approach. Work records the execution.**

## Example

Consider the Goal:

```text
Add employee performance reviews.
```

MDE first reads the selected Strategy.

During Requirements work, the Strategy uses the Meta-model to determine which Requirements concepts are relevant. That might identify:

- Employee Entity changes;
- Performance Review Entity;
- Review Use Cases;
- Roles;
- Business Rules.

During Design, the Strategy reads those Requirements and the existing Architecture. The Meta-model defines which Design concepts are applicable, while Architecture constrains how they may be realized.

During Build, the Strategy directs implementation according to the approved Design and Architecture.

During Verification, the Strategy determines when the resulting App is checked: after every stage, or when the user asks. `mde verify` proves the Targets' Checks by script, and a second agent audits what needs judgment. A failure gets one fix; if it persists, the work stops and reports.

Between stages the user decides whether to move on. Throughout the process, Work records the current stage and status, progress, questions, findings, reviews, and history. When the Goal looks achieved, the AI says so; the user decides.

## Ownership summary

```text
Concept        Owning area       Purpose

Meta-model     Method            Defines knowledge concepts and completeness
Architecture   Specs             Defines structural and technology decisions
Goal           Work              Defines the desired current outcome
Strategy       Method            Orchestrates how the Goal is pursued
Work           Work              Records execution context and history
```

The boundaries are intentional. Keeping these concepts separate allows MDE to remain adaptable without mixing application knowledge, methodology, intent, and execution state.
