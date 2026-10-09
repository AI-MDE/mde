# MDE Work Model: Project Concepts vs Method Concepts

This document presents the two-column model that separates **Project Concepts** from **Method Concepts**.

---

## 1. Overview

The model distinguishes between:

- **Project Concepts**: the things that exist in the project being developed.
- **Method Concepts**: the method used to achieve the project goals.

This helps clarify that the **project** and the **method** are related, but they are not the same kind of concepts.

---

## 2. Two Columns

## Project Concepts

These represent the application and its deliverables.

- **Project**
- **Architecture**
- **Goal**
- **Stage**
- **App / Output**
- **Evidence**

## Method Concepts

These represent the process and control used to achieve the goals.

- **Strategy**
- **Target**
- **Feature**
- **Check**
- **Audit concern**
- **Verification**
- **Audit**
- **Review**

Three words, three actors: **verify** is what MDE does by script, **audit** is what MDE asks a second agent to judge, **review** is the user's decision.

---

## 3. Relationships

The key relationships are:

- **Goal defines Strategy**
- **Strategy organizes Targets**
- **Stage produces Targets**
- **Target uses Features**
- **Feature defines Checks and Audit concerns**
- **Checks are run by Verification** (`mde verify`)
- **Audit concerns are judged by Audit** (a second agent)
- **Verification and Audit produce Evidence**
- **Review decides on the Evidence** (the user)
- **Stage also produces App / Output**


---

## 4. Core Meaning of Each Concept

### Project Concepts

#### Project
The overall application context.

- Contains architecture and goals
- Spans multiple phases and releases

#### Architecture
Defines the intended system.

- Technology stack
- Structure
- Integrations
- Architectural decisions
- Reference for targets

#### Goal
Defines what we want to achieve.

- One or more goals per project
- Realized through a strategy
- Achieved by completing stages and collecting evidence

#### Stage
A unit of project work.

- One or more stages per goal (Requirements, Architecture, Design, and on)
- Produces outputs
- Produces one or more targets
- Invokes verification for its results

#### App / Output
The application or deliverables produced by the work.

- Working application
- Code
- Models
- Documents
- Configuration
- Other deliverables

#### Evidence
The durable record of what verification established.

- Records verification result
- Accumulates toward the goal
- Supports the decision that the goal has been achieved

---

### Method Concepts

#### Strategy
Defines how the goal is achieved.

- Guides the approach and workflow
- Defines the sequence and type of stages
- Determines verification rigor
- Adapts to the goal (for example: prototype, build, release)

#### Target
The contracted outcome produced by a stage.

- Specific architectural element or deliverable
- Derived from the project architecture
- Carries applicable features

#### Feature
Defines what must be true about the target: one piece of guidance, composed into each Target it impacts.

- Its impact on each Target: what to produce, and how
- Its *Verify*: the Checks a script or test run proves
- Its *Audit*: the concerns a second agent judges

Examples (`method/features/`):

- engineering-for-reuse
- readable-test-data
- end-to-end-tests
- captured-command-output

These are **build Features**: they apply to every build, through the Targets. Auditing, soft delete, versioning and the like are **optional Features**: an application applies them by choice, in its requirements (a business need) or its design (a technical choice), from the [optional Feature catalog](../method/optional-features/index.md), and realizes them in its design (see below).

#### Check
One question a script settles, in a Feature's *Verify*, compiled into the verification of each Target the Feature impacts (`targets/verification/<target>.md`). Each Check has an id its author writes (`<feature>/<promise>`, such as `readable-test-data/terms-verified`) and says how it is verified:

- **tool**: `mde verify` computes it
- **run**: a test suite proves it, from its report
- **environment**: it needs something not present (a deployment), and stays "not verified" until it can run

A question that needs judgment is not a Check: it is an Audit concern.

#### Audit concern
One question a Feature's *Audit* asks a second agent to judge, compiled into the audit view of the Feature's first Target (`targets/audit/<target>.md`): what no script settles, judged from the Specs and the running application, with a verdict (genuine, fake, not exercised) and a witness.

"Rule" is kept for the application's business rules, which the `guard` of an operation enforces (a word of the design vocabulary, not a Feature).

#### Verification
What MDE does by script: `mde verify` runs the Checks of each Target in scope, and reports per Target.

Examples:

- test runner
- schema validator
- code inspection by a tool
- runtime check

#### Audit
What MDE asks a second agent to do: a fresh session that did not build the work judges the Audit concerns of each Target in scope, and writes an Audit Report (`evidence/audit/<target>.md`). `/verify` runs the verification, then the audit.

#### Review
The user's decisions on the work and its Evidence, through the Workbench's Reviews and Annotations and `/review`. Verification and audit inform a review; they never replace it.

#### Checks and proofs

Build Features have Checks and Audit concerns; optional Features have promises. Both are proven by tagged scenarios: an optional Feature applied to an object (`optimistic-concurrency` on ServiceRequest, in its requirements, realized by its design as a version column) is proven by scenarios tagged `@feature:optimistic-concurrency/<promise>` that perform one of ServiceRequest's operations, promise by promise and object by object. The Evidence reports both: each Check under its Target, and each optional Feature's promises per application under Features.

---

## 5. Structural View

```text
Project Concepts
  Project
    ├── Architecture
    ├── Goal
    ├── Stage
    ├── App / Output
    └── Evidence

Method Concepts
  Strategy
    ├── Target
    ├── Feature
    ├── Check
    ├── Audit concern
    ├── Verification
    ├── Audit
    └── Review
```

---

## 6. Relationship View

```text
Goal ──defines──> Strategy
Strategy ──organizes──> Target
Stage ──produces──> Target
Stage ──produces──> App / Output
Target ──uses──> Feature
Feature ──defines──> Check
Feature ──defines──> Audit concern
Check ──run by──> Verification
Audit concern ──judged by──> Audit
Verification ──produces──> Evidence
Audit ──produces──> Evidence
Review ──decides on──> Evidence
```

---

## 7. Mermaid Diagram

```mermaid
---
config:
  layout: fixed
---
flowchart LR
 subgraph P["Project Concepts"]
        P2["Architecture"]
        P3["Goal"]
        P4["Stage"]
        P5["App / Output"]
        P6["Evidence"]
  end
 subgraph M["Method Concepts"]
        M1["Strategy"]
        M2["Target"]
        M3["Feature"]
        M4["Check"]
        M5["Verification"]
        M6["Audit concern"]
        M7["Audit"]
        M8["Review"]
  end
    P4 --> P5
    M1 --> M2
    M4 -- run by --> M5
    P3 --> P4
    M2 -- uses --> M3
    M3 -- has --> M4
    P3 -- defines --> M1
    P4 -- produces --> M2
    M5 -- produces --> P6
    M3 -- has --> M6
    M6 -- judged by --> M7
    M7 -- produces --> P6
    M8 -- decides on --> P6
```

---

## 8. Working Principle

A compact way to state the model is:

- **Project concepts describe the application and its deliverables.**
- **Method concepts describe the process used to achieve the goals.**
- **Goals define strategies.**
- **Stages produce targets and outputs.**
- **Targets carry features.**
- **Features define Checks and Audit concerns.**
- **Verification (script) and audit (second agent) produce evidence; review (the user) decides.**

---

## 9. Short Summary

The project side answers:

> **What are we building and what have we produced?**

The method side answers:

> **How do we drive the work and verify the results?**

That is the essential distinction between the two columns.
