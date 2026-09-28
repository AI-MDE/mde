# MDE Architecture

## Purpose

The MDE architecture separates application knowledge from reusable engineering knowledge.

This separation allows the same method to be reused across many applications while applications retain their own durable business and design specifications.

## High-Level Architecture

```text
User
  ↓
AI Conversation
  ↓
Plans & Specifications
  ↓
Method
  ├── Rules
  ├── Targets
  ├── Templates
  └── Validation
  ↓
Generated Application
  ↓
Workbench & Review
```

## Major Components

### Plans

Plans capture user intent, engineering decisions, impact, tasks, evidence, and release status for a specific change.

### Specifications

Specifications preserve the application's durable business and design knowledge.

### Method

The method provides reusable engineering knowledge used to evaluate, generate, and validate application changes.

### Generated Application

The generated application is the business system produced and evolved through MDE.

### Workbench

The Workbench provides visualization, review, annotation, and navigation throughout the engineering process.

## Design Philosophy

MDE separates:

- **Application Knowledge** — unique to each project.
- **Engineering Knowledge** — reusable across projects.

This allows applications to evolve while the method and capability knowledge continue to improve.
