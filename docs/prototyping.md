# Prototyping and Progressive Visualization

This document records MDE's current prototyping approach and the planned rollout.

## Principle: start high, then elaborate

MDE should not begin a new Requirements effort by immediately asking for detailed business rules, edge cases, validations, permissions, field-level decisions, or implementation details.

Work begins at the highest useful abstraction level:

```text
Conceptual → Structural → Behavioral → Detailed → Implementation
```

The AI first establishes the shape of the application: major business concepts, relationships, actors, goals, and use cases. It descends into detail only when the current Goal requires that detail.

A missing detailed rule during conceptualization is not a defect merely because it will eventually be needed.

## Prototype requirements

A Prototype Goal normally uses lightweight Requirements:

- major entities and concepts;
- major relationships;
- major use cases;
- representative terminology;
- only the business rules necessary to understand or exercise the prototype.

The AI should prefer proposing a coherent high-level model and letting the user correct it rather than repeatedly interrupting conceptualization with detailed questions.

Industry knowledge and reusable patterns may inform that proposal, but the resulting application model owns its vocabulary. Patterns should inform semantics, not force their internal terminology into the application.

## Visualize Requirements

After Requirements are sufficiently defined for the current Goal, MDE may offer:

> **Would you like to visualize the requirements before proceeding?**

This capability is available whether or not the current Strategy is Prototyping.

Requirements visualization is intended to make the model tangible through:

- entities and relationships;
- representative seed/sample data;
- instance navigation;
- major use-case walkthroughs using the same representative data.

It answers:

> **Is this the right business/application model?**

Seed data is therefore useful before testing. It can support understanding, prototyping, demonstrations, scenarios, and later verification.

## Visualize UI

A subsequent optional step can visualize the application UI.

It answers:

> **Is this the right user interaction?**

This is distinct from Requirements visualization. The first validates the model and behavior being described; the second validates pages, navigation, controls, and interaction.

## Backend mode

For UI visualization, backend execution is an implementation choice:

- **normal backend** — build the selected stack normally, including its API, services, repository, and database;
- **simulated backend** — use the existing Runtime with replaceable persistence such as JSON/seed data or an in-memory repository.

The simulated option should preserve the same application-facing semantics so it can be replaced by the normal backend without throwing away the UI.

## Implementation phases

### Phase 1 — current

The Prototype Strategy itself is the implementation:

- no Targets selected by default;
- minimal Method guidance;
- lightweight, conceptual-first Requirements;
- normal full-app generation;
- selected Architecture and stack remain authoritative;
- no prototype-specific simulation.

### Phase 2 — planned

Introduce a prototype-oriented stack that uses the existing Runtime with simulated persistence. This makes UI exploration faster without creating a separate semantic model or a disposable UI architecture.

### Phase 3 — pending definition

The project intentionally leaves Phase 3 undefined until its scope is explicitly agreed.

## Relationship to Strategy

Visualization is a capability, not a mandatory stage and not exclusive to Prototyping. Strategy decides the rigor, required depth, controls, and whether any capability becomes required.

The Prototype Strategy stays light. Guided Strategies may require deeper Requirements, selected Targets, verification, or Evidence, but they should still begin high and progressively elaborate rather than starting with low-level detail.
