# MDE Overview

MDE is a method-driven framework for using AI agents to build, modernize, integrate, and evolve software through governed plans, durable specifications, target profiles, templates, manifests, and traceable artifacts.

It is not just code generation. MDE gives AI a controlled way to move from business intent and design into source code, tests, documentation, release evidence, and continuous improvement.

![MDE overview](overview.png)

## Vision

MDE aims to make software development cumulative rather than repetitive. Each project should produce not only an application, but also reusable knowledge: business intent, specifications, architecture, design decisions, patterns, capabilities, and evidence.

The goal is to help teams produce complete, well-architected business applications while preserving the knowledge needed to change those applications safely over time.

## Why MDE?

AI can generate code quickly, but speed alone is not enough for enterprise application development. Real applications require requirements, architecture, traceability, business rules, review, testing, release control, and long-term evolution.

MDE provides a structured way for AI to work within software engineering discipline:

- requirements are captured as durable specifications;
- plans control change;
- architecture and design are explicit;
- generated artifacts are traceable;
- evidence is recorded;
- releases happen through branches;
- knowledge accumulates across projects.

## Framework Principles

### 1. Deliberate Simplicity

Explore the complete problem before simplifying. The best solutions emerge from understanding, not assumptions.

MDE does not simplify by ignoring complexity. It first understands requirements, constraints, architecture, and trade-offs, then reduces unnecessary complexity deliberately.

### 2. Complete by Default

Generate complete, production-ready applications rather than skeletons or scaffolding.

MDE aims to produce applications with useful functionality, not code fragments that require a developer to finish the real work manually.

### 3. Specifications Are First-Class Assets

Business intent, requirements, architecture, and design are enduring assets that evolve alongside the source code.

In MDE, specifications are not temporary analysis notes. They preserve the understanding that explains what was built and why.

### 4. Architecture Matters

Functionality is never achieved at the expense of architectural integrity.

Both the MDE framework and the applications it generates should be built on sound architecture. Good architecture begins with understanding and enables long-term evolution.

### 5. Knowledge Compounds

MDE combines proven industry practices with knowledge gained from every project, creating a continuously growing foundation of reusable assets.

Knowledge includes business capabilities, specifications, architecture, design patterns, external references, standards, templates, examples, and implementation patterns.

### 6. Method Before Automation

Consistent results come from a sound method, not just a powerful AI model.

MDE gives AI a repeatable engineering process before asking it to automate implementation.

### 7. Human-Guided AI

People define intent, make decisions, and approve change. AI accelerates execution within that controlled process.

MDE keeps judgment with the user while using AI to analyze, generate, verify, and document work.

## Long-Term Vision

MDE's long-term vision is to become a comprehensive application engineering platform for greenfield development, brownfield modernization, enterprise integration, and continuous application evolution.

That vision includes:

- **Greenfield development** of complete, production-ready business applications.
- **Brownfield modernization** of existing applications through controlled, incremental change.
- **Enterprise integration** across APIs, databases, messages, files, identity providers, and third-party platforms.
- **Technology evolution** where applications can move to new stacks while preserving business intent.
- **Knowledge accumulation** where every project enriches the framework and future projects.
- **AI-assisted engineering** guided by a disciplined method rather than loose prompting.

The ultimate goal is simple:

> Build applications. Build knowledge. Continuously improve both.

## How MDE Differs

| Approach | Typical Behavior | MDE Position |
|---|---|---|
| Ad hoc prompting | AI responds to isolated prompts. | AI works through governed plans and method rules. |
| Code generation | Produces code quickly, often without durable intent. | Produces specs, code, tests, docs, manifests, and evidence. |
| Traditional documentation | Docs often drift from code. | Specs and generated artifacts evolve through the same plan process. |
| One-off project work | Knowledge is lost between projects. | Knowledge is captured and reused as framework assets. |
| Big-bang rewrites | Existing systems are replaced at high risk. | Brownfield change is incremental, traceable, and governed. |

## Core Concepts

- **Specifications** preserve durable business and design knowledge.
- **Plans** govern a specific change from intent through evidence.
- **Branches** group one or more plans into a releasable unit.
- **Rules** define engineering standards and constraints.
- **Targets** define the deliverables required by a change.
- **Templates** provide reusable generation patterns.
- **Validation** checks that outputs satisfy rules, targets, and specifications.
- **Workbench** supports review, navigation, annotation, and visibility.

## Lifecycle Overview

```text
Start Branch
    ↓
Start Plan
    ↓
Evaluate Impact
    ↓
Go / Generate
    ↓
Validate and Record Evidence
    ↓
Review
    ↓
Release Branch
```

MDE keeps the user focused on intent while the method provides the discipline needed to analyze, generate, validate, and release work safely.
