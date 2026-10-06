# MDE Work Model: Project Concepts vs Method Concepts

This document captures the corrected two-column model that separates **Project Concepts** from **Method Concepts**.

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
- **Step**
- **App / Output**
- **Evidence**

## Method Concepts

These represent the process and control used to achieve the goals.

- **Strategy**
- **Target**
- **Feature**
- **Verification Rule**
- **Verification**

---

## 3. Corrected Relationships

The corrected key relationships are:

- **Goal defines Strategy**
- **Strategy organizes Targets**
- **Step produces Targets**
- **Target uses Features**
- **Feature defines Verification Rules**
- **Verification Rules are executed by Verification**
- **Verification produces Evidence**
- **Step also produces App / Output**

This corrects the earlier confusion around some of the arrows.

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
- Achieved by completing steps and collecting evidence

#### Step
A unit of project work.

- One or more steps per goal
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
- Defines the sequence and type of steps
- Determines verification rigor
- Adapts to the goal (for example: prototype, build, release)

#### Target
The contracted outcome produced by a step.

- Specific architectural element or deliverable
- Derived from the project architecture
- Carries applicable features

#### Feature
Defines what must be true about the target.

- Includes expectations
- Includes verification rules
- May represent framework capabilities or design concerns

Examples:

- auditing
- validation
- security
- versioning

#### Verification Rule
A concrete rule derived from the feature.

- Defines how to verify the expectation
- May be automated or manual

#### Verification
Executes the verification rules.

Examples:

- test runner
- schema validator
- code inspection
- AI review
- human review
- runtime check

---

## 5. Structural View

```text
Project Concepts
  Project
    ├── Architecture
    ├── Goal
    ├── Step
    ├── App / Output
    └── Evidence

Method Concepts
  Strategy
    ├── Target
    ├── Feature
    ├── Verification Rule
    └── Verification
```

---

## 6. Relationship View

```text
Goal ──defines──> Strategy
Strategy ──organizes──> Target
Step ──produces──> Target
Step ──produces──> App / Output
Target ──uses──> Feature
Feature ──defines──> Verification Rule
Verification Rule ──executed by──> Verification
Verification ──produces──> Evidence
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
        P4["Step"]
        P5["App / Output"]
        P6["Evidence"]
  end
 subgraph M["Method Concepts"]
        M1["Strategy"]
        M2["Target"]
        M4["Verification Rule"]
        M5["Verification"]
  end
    P4 --> P5
    M1 --> M2
    M4 --> M5
    P3 --> P4
    M2 -- has --> M4
    P3 -- defines --> M1
    P4 -- produces --> M2
    M5 -- produces --> P6
```

---

## 8. Working Principle

A compact way to state the model is:

- **Project concepts describe the application and its deliverables.**
- **Method concepts describe the process used to achieve the goals.**
- **Goals define strategies.**
- **Steps produce targets and outputs.**
- **Targets carry features.**
- **Features define verification rules.**
- **Verification produces evidence.**

---

## 9. Short Summary

The project side answers:

> **What are we building and what have we produced?**

The method side answers:

> **How do we drive the work and verify the results?**

That is the essential distinction between the two columns.
