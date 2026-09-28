# MDE Method

## Purpose

An MDE Method defines the reusable engineering process used to transform user intent into validated application changes.

It captures the engineering knowledge that guides analysis, planning, generation, validation, and evolution independently of any specific application.

## Core Components

### Rules

Rules define the engineering standards and constraints that guide planning, generation, and validation.

### Targets

Targets define the deliverables MDE can produce or update. They are consulted during evaluation to determine impact and again during validation to verify completeness.

### Templates

Templates provide reusable generation logic used to produce target artifacts.

### Validation

Validation verifies that generated artifacts satisfy the method's rules, targets, specifications, and quality expectations.

## Execution Flow

Although users interact with MDE through a small number of commands, the method executes a structured engineering process.

```text
User Intent
    ↓
Clarify Intent and Scope
    ↓
Apply Rules
    ↓
Determine Target Impact
    ↓
Produce Engineering Tasks
    ↓
Generate Artifacts
    ↓
Validate Results
    ↓
Repair Confirmed Defects
    ↓
Record Evidence
    ↓
Finalize (Go)
```

## Example Tasks

A plan's `tasks.md` records the method-owned work sequence.

```md
## Tasks

1. Define scope
2. Establish applicable rules
3. Define impact and method targets
4. Plan the manifest
5. Generate or update artifacts
6. Validate generated artifacts
7. Repair defects within confirmed scope
8. Record evidence
9. Finalize — accept and commit the proven set (Go)
```

Validation may include planning checks, implementation checks, template-shape checks, and AI semantic review against specs, capability intent, templates, targets, and related artifacts.

## Design Philosophy

The method captures reusable engineering knowledge while applications capture business-specific knowledge.

The same method can therefore be applied to many applications while improving over time.
