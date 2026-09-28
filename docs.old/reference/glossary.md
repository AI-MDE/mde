# MDE Glossary

This glossary is the authoritative vocabulary for Release 1.

## Preferred Terminology

- **Application** - the generated or managed software system.
- **Application Area / Application Capability** - a meaningful area of the application from the user's point of view.
- **Application Feature** - a specific user-visible behavior or function within an application area.
- **Branch** - a release container.
- **Entity** - a business object whose state, rules, relationships, and operations are specified.
- **Feature** - a method feature: reusable method guidance for a coherent MDE concern.
- **Method** - reusable MDE engineering knowledge: rules, targets, templates, and validation.
- **Plan** - a governed unit of change.
- **Specs** - durable business and application specifications.
- **Use Case** - a business interaction or workflow goal that describes how an actor gets value from the application.

## Active Plan

The plan currently being discussed, evaluated, or executed by the AI agent.

## Application

The software system being built, modernized, or evolved with MDE.

Example: an internal HR management system for a consulting organization.

## Application Area / Application Capability

A meaningful area of the application from the user's point of view.

Examples: Employee Records, Performance Management, Project Assignments.

## Application Feature

A specific user-visible behavior or function within an application area.

Example: Assign an employee to a project.

## Branch

A Git branch used as a release container for one or more plans.

`main` represents released state. Plan execution happens on a branch.

## Business Capability

A business ability the organization needs, independent of a specific screen or implementation.

Example: Manage employee assignments.

## Business Specs

Specs that describe the business problem and domain.

Examples: business intent, roles, workflows, use cases, business rules, entities, and glossary.

## Command

A user-visible lifecycle control used to mark important transitions, such as starting a branch, starting a plan, evaluating, executing, showing status, reviewing, or releasing.

See [Commands](commands.md) for command syntax.

## Design Specs

Specs that describe application design decisions.

Examples: architecture, technology stack, UI catalog, API catalog, data model, security decisions, and release policy.

## Entity

A business object whose state, rules, relationships, and operations are specified as part of the business model.

Examples: employee, performance review, project assignment.

## Evidence

Recorded proof that work was generated, checked, tested, reviewed, or otherwise verified.

## Feature

A method feature: reusable method guidance for a coherent MDE concern.

Features describe expected outputs, rules, checks, and supporting guidance that targets can compose.

Example: business glossary guidance under `.mde/method/features/business-requirements/glossary.md`.

## Manifest

A record of planned, created, modified, or owned artifacts.

The manifest supports traceability and validation.

## Method

The reusable engineering knowledge that guides MDE.

The method includes rules, targets, templates, and validation expectations.

## Plan

A governed unit of work that turns user intent into reviewed, attributable project change.

Plans live under `plans/<id>/` and include scope, discussion, impact, tasks, evidence, status, and release records.

## Plan Lifecycle

The state progression of a plan.

Typical lifecycle:

```text
draft -> evaluated -> executing -> executed / partially-executed / blocked -> released
```

## Plan Scope

The settled frame of a plan: intent, inclusions, exclusions, assumptions, constraints, and deferred items.

## Release

The act of packaging completed branch work into released state.

## Rule

A method standard or constraint that guides planning, generation, or validation.

## Specs

Durable project specifications that preserve business intent, requirements, rules, architecture, design decisions, and related knowledge.

Specs are first-class assets. They are maintained and evolved alongside code.

## Target

A method-defined deliverable area that MDE can produce or update.

Examples: Business Analysis, Application Design, Database, Backend, Frontend, Tests, Documentation.

## Template

Reusable generation logic used to produce or update target artifacts.

## Use Case

A business interaction or workflow goal that describes how an actor gets value from the application.

Use cases belong to business specs and can be referenced from design specs, UI pages, and application behavior.

Example: maintain employee profile.

## Validation

The process of checking generated work against rules, targets, specs, templates, and related artifacts.

## Workbench

A review and navigation companion for MDE projects.

The Workbench helps users inspect plans, artifacts, diagrams, evidence, specs, and annotations.
