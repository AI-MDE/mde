# Greenfield Application Walkthrough

> Background reference from earlier MDE/MDEX work. Historical paths and workflow terminology may differ from the current product. See the [documentation index](../README.md) for current guidance.

This walkthrough demonstrates how a typical developer can use MDE to take a greenfield application from an initial goal to delivery.

It is an example journey, not a prescribed workflow. The user remains in control of what happens next. MDE and the AI recommend useful next steps based on the goal and current state.

## Scenario

The user wants to build and deliver an Employee Performance Management application.

The walkthrough follows five things throughout the journey:

- **User** — what the user asks, decides, reviews, or changes.
- **Work** — the current Goal, Phase, and Active Strategy.
- **Specs** — the durable application knowledge known at that point.
- **AI** — how the AI performs the current work.
- **Output** — the result produced by that work.

The AI operates under the same contract throughout:

> Follow the rules. Be guided by the active strategy. Inspect the specs. Produce the required output.

## 1. Start with a Goal

**User**

> I want to build and deliver an Employee Performance Management application.

**MDE / AI**

MDE establishes the work. The AI interprets the goal, inspects any existing project context, and recommends a high-level path such as:

```text
Discover -> Model -> Prototype -> Build -> Verify -> Release
```

This is advice, not a mandatory sequence.

**Work**

```text
Goal: Deliver an Employee Performance Management application
Current Phase: Discover
Active Strategy: greenfield discovery
```

**Specs**

Initially empty or containing only existing project-level knowledge and constraints.

**Output**

An active Goal, an initial phase, and recommended next steps.

## 2. Discover the Application

**User**

The user describes the business problem, users, important capabilities, constraints, and examples in ordinary conversation.

**AI**

The AI is guided by the discovery strategy. It helps identify and clarify durable knowledge without forcing the user through a questionnaire or fixed process.

It distinguishes known information from gaps and assumptions and records durable knowledge in the applicable specs.

**Specs may now contain**

- application purpose and requirements;
- roles and stakeholders;
- initial entities and terminology;
- important business rules;
- candidate use cases;
- constraints and integration needs.

**Output**

Enough structured knowledge to support useful next work.

**AI recommendation**

The AI assesses the state and recommends a next step. It may recommend modeling the core domain, resolving a significant gap, or producing an early prototype.

The user decides.

## 3. Model the Core Application

Suppose the user chooses to model the domain.

**Work**

```text
Current Phase: Model
Active Strategy: modeling
```

**AI**

The AI inspects the applicable requirements and uses the MDE meta-model to structure the knowledge into concepts such as entities, attributes, relationships, business rules, roles, and use cases.

The user reviews important interpretations and decisions.

**Specs may now contain**

- Employee;
- Performance Review;
- Review Cycle;
- Manager and Employee roles;
- relationships among the concepts;
- business rules;
- core use cases.

**Output**

A coherent application model represented in the specs.

## 4. Establish Enough Architecture

The user may now choose architecture work, or the AI may recommend it because the next output requires architectural decisions.

**Work**

```text
Current Phase: Architecture
Active Strategy: greenfield architecture
```

**AI**

The AI inspects the requirements and existing architecture specs. It recommends only the architectural decisions needed to support the current goal and foreseeable work rather than designing the entire application upfront.

Material choices are surfaced to the user when they require a decision.

**Specs may now contain**

- application structure;
- selected technology stack;
- persistence approach;
- API approach;
- security constraints;
- deployment or integration constraints.

**Output**

Enough architecture to build or prototype safely.

## 5. Produce a Working Prototype

The user asks to see the application working.

The user might say naturally:

> Show me a working prototype of the employee review capability.

A concise command such as `build` may express the same intent. Commands are optional vocabulary for communicating intent; they do not define the procedure.

**Work**

```text
Current Phase: Prototype
Active Strategy: prototype
```

**AI**

The AI inspects the current specs and architecture and produces a working vertical slice using real application components where practical.

**Output**

A running slice of the application that can be exercised and reviewed.

## 6. Learn and Refine

The prototype produces evidence.

The user may discover that the requirements, model, UX, or architecture should change.

For example:

> Managers should not create the review. HR starts the review cycle and the manager completes it.

The AI identifies the affected knowledge and implementation. Durable changes are reflected in the specs, and affected outputs are updated as appropriate.

The work may temporarily return to discovery, modeling, architecture, or another useful phase.

There is no violation of workflow because MDE does not require a fixed sequence.

**Output**

Improved specs and implementation based on real feedback.

## 7. Build Additional Slices

When the user wants to continue implementation:

**Work**

```text
Current Phase: Build
Active Strategy: build
```

**AI**

The AI inspects the applicable specs, determines the required output, and implements meaningful vertical slices while respecting the rules and architecture constraints.

Examples might include:

- create review cycle;
- assign reviews;
- manager completes review;
- employee acknowledges review;
- reporting and administration.

Each slice creates another opportunity to run, inspect, verify, and refine the application.

**Output**

An increasingly complete working application.

## 8. Verify

The user can request verification at any useful point, not only at the end.

The user may say:

> Verify what we have built so far.

or use the concise `verify` intent.

**Work**

```text
Current Phase: Verify
Active Strategy: verification
```

**AI**

The AI compares the relevant output with the applicable specs and verification expectations. Depending on the work and required rigor, this may include requirements coverage, business-rule realization, scenarios and tests, static checks, architecture conformance, security checks, and documentation consistency.

**Output**

Evidence of what conforms, what does not, what remains unknown, and what should be addressed.

Verification findings feed back into the work rather than forcing a terminal pass/fail workflow state.

## 9. Review

The user may request a review of any meaningful aspect of the work: requirements, model, architecture, UX, implementation, verification evidence, or the running application.

**Work**

```text
Current Phase: Review
Active Strategy: review
```

**AI**

The AI presents the relevant artifacts, changes, impacts, and unresolved issues for human review.

Review may result in acceptance, new decisions, specification changes, implementation changes, or additional verification.

**Output**

Reviewed work and any resulting decisions or follow-up work.

## 10. Release

When the user decides the result is ready to deliver, release becomes the current work.

**Work**

```text
Current Phase: Release
Active Strategy: release
```

**AI / MDE**

The AI inspects the applicable release requirements and current verification evidence. MDE warns about unresolved gaps or unavailable evidence. The user remains responsible for the decision to proceed where policy permits.

**Output**

A coherent released application and preserved work history.

## A Real Journey Is Not Linear

A realistic journey may look more like:

```text
Goal
  -> Discover
  -> Model
  -> Prototype
  -> Discover a requirement gap
  -> Update Specs
  -> Prototype again
  -> Architecture decision
  -> Build
  -> Verify
  -> Fix
  -> Review
  -> Build another slice
  -> Verify
  -> Release
```

The path adapts as knowledge and evidence develop.

## What MDE Is Doing Throughout

MDE does not force the user through a predefined lifecycle. It maintains enough state and discipline for the AI and user to work coherently.

At any point:

```text
User intent
    |
    v
Work
  Goal
  Current Phase
  Active Strategy
    |
    v
AI
  Follow Rules
  Be guided by Strategy
  Inspect Specs
  Produce Output
    |
    v
Result
    |
    +-> update knowledge or implementation
    +-> verify where useful
    +-> assess current state
    +-> recommend next work
```

## What This Walkthrough Demonstrates

The Goal provides continuity while the path remains flexible.

The user controls the journey.

The AI recommends useful next work and performs the selected work.

Work holds the Goal, Current Phase, and Active Strategy.

Rules remain applicable throughout.

Strategies guide how the current kind of work is performed.

Specs define the durable application knowledge and required output and are structured by the meta-model.

Commands are optional concise expressions of user intent.

The resulting behavior is goal-directed and disciplined without requiring a rigid workflow.