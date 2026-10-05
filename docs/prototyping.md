# Prototyping and Progressive Visualization

This document records MDE's prototyping approach.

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

## How a prototype runs

By default a prototype runs on the MDE runtime, in the Workbench, against JSON data: no backend code, no SQL. The runtime reads the entity specs as written (attributes, operations, states and transitions, the Authorization table), so the prototype is usable as soon as the seed data exists. The user browses it live in the Workbench, from a list to a record to its related records.

The [Prototype Strategy](../method/strategy/prototype.md) works in four steps, each shown to the user and corrected before the next:

1. use cases and the logical data model, as diagrams;
2. the data, with navigation: the primary entities, each with a data profile and connected sample data;
3. the site navigation: the page set and the navigation diagram;
4. optionally, the web pages: a frontend the AI generates in the chosen stack's frontend technology, calling the runtime's API against the same data.

In terms of the [stages](goals-and-strategies.md#stages), the runtime stands in for most of the build: Backend is the runtime plus the seed data, there is no skeleton to generate, and the Frontend is the Workbench's Live view or the generated pages.

A user may instead choose a full stack, for example to try the real technology; the prototype is then built as the application itself, with its own backend and database, and run before it is reported.

When the next Goal is to build the application, the prototype's Specs and pages carry over as its starting point.

## Relationship to Strategy

Visualization is a capability, not a mandatory stage and not exclusive to Prototyping. Strategy decides the rigor, required depth, controls, and whether any capability becomes required.

The Prototype Strategy stays light. Guided Strategies may require deeper Requirements, selected Targets, verification, or Evidence, but they should still begin high and progressively elaborate rather than starting with low-level detail.
