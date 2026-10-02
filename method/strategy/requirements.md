# Requirements

What the application means, needs, allows, constrains, and expects, captured in Specs as the [Requirements](../metamodel/requirements/README.md) concepts define. Part of the [Strategy](README.md).

**Targets:** [business requirements](../targets/requirements/business-requirements.md).

## Progressive elaboration

Requirements work starts at the highest useful abstraction level and moves downward as the Goal needs more precision:

```text
Conceptual → Structural → Behavioral → Detailed → Implementation
```

Establish the overall business/application shape before pursuing lower-level detail. Early work should focus on major concepts, relationships, actors, goals, and use cases. Do not interrupt conceptualization with detailed business rules, exceptions, validations, permissions, field-level choices, or implementation questions merely because those details will eventually be needed.

Ask a lower-level question when its answer is necessary to advance the current work or when material business policy cannot safely be inferred. Otherwise, state a reasonable provisional assumption or defer the detail until the work reaches that level.

This principle applies to both Prototyping and Guided work. Strategy controls how far the Requirements must be elaborated, not whether the work begins conceptually.

## Control

Requirements are ready for dependent design or building when the relevant ones are in Specs, the material open questions are in `work/current/questions.md`, and the user has reviewed or accepted them for the intended scope. They may keep evolving afterwards.

- **soft** — Requirements may live in conversation at first and evolve informally. Capture them in Specs once they settle, or before code relies on them, whichever comes first. Do not hold up exploratory work to write Specs.
- **strong** — Design and building for a scope wait until its requirements are captured and the user has accepted them. Strong rigor may require deeper elaboration, but it still proceeds from conceptual understanding toward detail rather than beginning with low-level interrogation.

When Requirements are sufficiently defined for the current Goal, the user may choose to [visualize them](../../docs/prototyping.md#visualize-requirements) before proceeding. Visualization is a capability, not a universal gate.
