# Walkthrough Design: MDE Method Simulator

## Purpose

The MDE walkthrough is not just documentation. It is a **method simulator**.

The simulator replays a recorded MDE scenario step by step so the user can understand:

- what the user typed;
- what the AI responded;
- what concepts are involved;
- what commands/actions occur;
- what files are created or changed;
- what output is produced;
- why the step matters.

The user can move through the walkthrough by pressing **Next** and **Previous**.

The goal is to teach the MDE method by showing the process in action.

---

# Core Idea

Traditional documentation explains concepts separately.

The simulator teaches by replaying the lifecycle:

```text
Discovery
    ↓
Evaluation
    ↓
Execution
    ↓
Verification
    ↓
Release
```

Each step shows:

```text
Input
    ↓
AI / MDE action
    ↓
Artifact change
    ↓
Learning point
```

---

# Simulator Structure

A simulator contains a table of contents and a sequence of steps.

```yaml
simulator:
  id: employee-records-walkthrough
  title: Employee Records Walkthrough
  description: Replay of an MDE plan from discovery through release.
  objective: Teach how MDE turns intent into artifacts and evidence.
  prerequisites:
    - MDE installed
    - Demo repository available
  steps:
    - S01
    - S02
    - S03
```

---

# Step Schema

Each step should follow a consistent schema.

```yaml
step:
  id:
  title:
  phase:
  objective:
  expected_learning:
  concepts:
  user_input:
  ai_response:
  commands:
  actions:
  artifact_changes:
  outputs:
  rationale:
  notes:
```

---

# Step Fields

## id

Unique step identifier.

Example:

```yaml
id: S03
```

## title

Human-readable step title.

Example:

```yaml
title: Define Scope
```

## phase

Lifecycle phase.

Allowed values:

```text
Discovery
Evaluation
Execution
Verification
Release
```

## objective

What this step is trying to accomplish.

Example:

```yaml
objective: Establish the context boundary for the user intent.
```

## expected_learning

What the user should understand after this step.

Example:

```yaml
expected_learning: The user understands that scope is the context boundary of the intent.
```

## concepts

Concepts explained or demonstrated by the step.

Example:

```yaml
concepts:
  - Intent
  - Scope
  - Discovery
```

## user_input

What the user said or keyed in during the recorded walkthrough.

Example:

```yaml
user_input:
  text: |
    Implement Employee Records capability.
```

## ai_response

What the AI responded during the recorded walkthrough.

Example:

```yaml
ai_response:
  text: |
    I will start discovery for the Employee Records capability and identify the intent and scope.
```

## commands

Commands used in the step, if any.

Example:

```yaml
commands:
  - mde start "Implement Employee Records capability"
```

Some discovery steps may not have explicit commands if they are conversational.

## actions

What MDE or the AI did during the step.

Example:

```yaml
actions:
  - Created initial plan folder
  - Captured user intent
  - Initialized scope.md
  - Updated log.md
```

## artifact_changes

Files created or changed during the step.

Each artifact change may include before/after content or a diff.

Example:

```yaml
artifact_changes:
  - artifact: scope.md
    change_type: created
    before: ""
    after: |
      # Plan Scopeification

      ## Intent

      Implement Employee Records capability.
```

## outputs

Artifacts or visible results produced by the step.

Example:

```yaml
outputs:
  - plans/001/scope.md
  - plans/001/log.md
```

## rationale

Why this step matters.

Example:

```yaml
rationale: Intent is captured before evaluation so the plan has a clear user-owned purpose.
```

## notes

Optional implementation or teaching notes.

Example:

```yaml
notes: Scope is not impact. Impact is derived later during evaluation.
```

---

# Suggested UI Sections Per Step

Each simulator step page should show the same major sections.

```text
Step Header
Objective
Expected Learning
Concepts
User Input
AI Response
Commands
Actions Taken
Artifact Changes
Outputs Produced
Why This Matters
Notes
```

Sections should be collapsible so the page does not become overwhelming.

Recommended default:

| Section | Default |
|---|---|
| Objective | Open |
| User Input | Open |
| AI Response | Open |
| Artifact Changes | Open |
| Concepts | Collapsed |
| Commands | Collapsed |
| Actions | Collapsed |
| Rationale | Collapsed |
| Notes | Collapsed |

---

# Suggested Page Layout

```text
+------------------------------------------------------------+
| Step 3: Define Scope                         [Prev] [Next] |
+------------------------------------------------------------+

Phase: Discovery

Objective
-------------------------------------------------------------
Establish the context boundary for the intent.

User Input
-------------------------------------------------------------
"Scope includes Employee Records."

AI Response
-------------------------------------------------------------
"Employee Records will be treated as the plan boundary."

Artifact Changes
-------------------------------------------------------------
scope.md
  + Scope:
  +   Employee Records

[Concepts] [Commands] [Actions] [Rationale] [Notes]
```

---

# Artifact Diff View

Artifact changes are one of the most important teaching tools.

Example:

```diff
# scope.md

+ ## Intent
+
+ Implement Employee Records capability.
+
+ ## Scope
+
+ Employee Records capability.
```

The simulator should show the user exactly what changed after each step.

---

# Table of Contents

The simulator should include a left-side or top-level table of contents.

```text
Discovery
  S01 Start Plan
  S02 Capture Intent
  S03 Define Scope
  S04 Import Material
  S05 Review Imported Material
  S06 Prototype
  S07 Refine Specification
  S08 Record Decisions
  S09 Finalize Spec

Evaluation
  S10 Evaluate Plan
  S11 Review Impact
  S12 Review Tasks
  S13 Review Manifest
  S14 Approve Evaluation

Execution
  S15 Execute Plan
  S16 Review Generated Artifacts
  S17 Review Evidence
  S18 Review Status

Verification
  S19 Verify Use Cases
  S20 Verify Intent
  S21 Review Pending Execution

Release
  S22 Release Plan
  S23 Review Release Record
```

---

# Proposed Walkthrough Outline

## Phase 1: Discovery

Discovery is the open, iterative phase where the plan is understood and defined.

### S01 Start Plan

Purpose:

Start a new plan from a user request.

Shows:

- user input;
- initial AI response;
- plan folder creation;
- initial `scope.md`;
- initial `log.md`.

### S02 Capture Intent

Purpose:

Capture what the user wants to accomplish.

Shows:

- intent statement;
- why intent is not impact;
- how intent appears in `scope.md`.

### S03 Define Scope

Purpose:

Define the context boundary for the intent.

Shows:

- scope as context;
- in-scope and out-of-scope items;
- how scope constrains later evaluation.

### S04 Import Material

Purpose:

Bring external user-supplied material into the plan.

Shows:

- imported document;
- `imports/` folder;
- imported material as discovery input.

### S05 Review Imported Material

Purpose:

Show how imported material may trigger discussion.

Shows:

- AI review of imported material;
- possible conflict with existing Specs or application artifacts;
- discussion captured in `discussion.md`.

### S06 Prototype

Purpose:

Use prototype output to clarify intent or scope.

Shows:

- prototype generation;
- `prototype/` folder;
- user choosing an option;
- prototype as discovery, not execution.

### S07 Refine Specification

Purpose:

Update the plan definition based on discussion, imports, and prototypes.

Shows:

- updated intent or scope;
- assumptions;
- constraints.

### S08 Record Decisions

Purpose:

Capture settled choices from the discovery discussion.

Shows:

- decision examples;
- rationale;
- how decisions shape the final spec.

### S09 Finalize Spec

Purpose:

Complete discovery and finalize the plan definition.

Outputs:

- `scope.md`;
- `discussion.md`;
- `imports/`;
- `prototype/`.

## Phase 2: Evaluation

Evaluation analyzes the finalized plan definition.

### S10 Evaluate Plan

Purpose:

Run evaluation against the completed spec.

Shows:

- command;
- evaluation process;
- impact generation.

### S11 Review Impact

Purpose:

Show what the plan affects.

Outputs:

- `impact.md`.

Explains:

```text
Intent + Scope → Impact
```

### S12 Review Tasks

Purpose:

Show executable work derived from impact.

Outputs:

- `tasks.md`.

### S13 Review Manifest

Purpose:

Show planned artifact trace.

Outputs:

- `output.manifest`.

### S14 Approve Evaluation

Purpose:

Confirm that the evaluation is ready for execution.

Shows:

- user approval;
- plan moving toward execution.

## Phase 3: Execution

Execution performs the work.

### S15 Execute Plan

Purpose:

Run `mde go`.

Shows:

- build/generation actions;
- durable artifacts created or modified.

### S16 Review Generated Artifacts

Purpose:

Show what changed in Specs, source, tests, or docs.

Outputs:

- Specs artifacts;
- source artifacts;
- documentation;
- tests.

### S17 Review Evidence

Purpose:

Show proof of execution.

Outputs:

- `evidence.md`.

### S18 Review Status

Purpose:

Show final execution status.

Outputs:

- `status.md`.

Explains:

- executed;
- partially-executed;
- verification debt;
- pending execution.

## Phase 4: Verification

Verification checks that the implementation satisfies the intent.

### S19 Verify Use Cases

Purpose:

Show how use cases validate the implementation.

Explains:

```text
Intent
  ↓
Use Cases
  ↓
Tests / Verification
```

### S20 Verify Intent

Purpose:

Check whether the produced implementation satisfies the original intent.

Shows:

- trace from intent to use cases;
- trace from use cases to artifacts;
- evidence.

### S21 Review Pending Execution

Purpose:

Explain work that is ready but could not run due to environment limitations.

Examples:

- integration tests;
- screenshots;
- database checks;
- coverage.

## Phase 5: Release

Release delivers the completed plan into the released version.

### S22 Release Plan

Purpose:

Run release.

Shows:

- release command;
- release validation;
- merge/tag behavior.

### S23 Review Release Record

Purpose:

Show final release evidence.

Outputs:

- `release.md`.

---

# Step Example

```yaml
step:
  id: S03
  title: Define Scope
  phase: Discovery

  objective: Establish the context boundary for the user intent.

  expected_learning: The user understands that scope is the context boundary within which intent is interpreted.

  concepts:
    - Scope
    - Discovery
    - Plan Boundary

  user_input:
    text: |
      The scope is Employee Records, including Employee and Department.

  ai_response:
    text: |
      I will treat Employee Records as the plan boundary and exclude Assignment Management and Performance Management.

  commands: []

  actions:
    - Updated scope.md
    - Added In Scope section
    - Added Out of Scope section

  artifact_changes:
    - artifact: plans/001/scope.md
      change_type: modified
      before: |
        ## Scope

        Pending.
      after: |
        ## Scope

        Employee Records is the context boundary for this plan.

        ### In Scope

        - Employee
        - Department

        ### Out of Scope

        - Assignment Management
        - Performance Management

  outputs:
    - plans/001/scope.md

  rationale: Scope prevents evaluation from expanding into unrelated parts of the system.

  notes: Scope is not impact. Impact will be derived later during evaluation.
```

---

# Key Design Principle

Each simulator step should answer:

```text
What is happening?
Why is it happening?
What did the user say?
What did the AI do?
What changed?
What did we learn?
```

The walkthrough should teach the method by replaying a real plan, not by explaining the method abstractly.
