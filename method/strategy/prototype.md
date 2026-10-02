---
title: Prototype
description: Explore and build directly; Targets and Evidence are optional.
order: 1
---

# Prototyping Strategy

Use this Strategy when the current Goal is to discover and demonstrate a working prototype. The Goal names the desired result; this Strategy controls how much Method structure is useful while reaching it.

## Outcome

Produce a running result the user can try, with enough explanation to understand what works and what remains tentative. The user decides when the Prototype Goal has been achieved and what, if anything, becomes the next Goal.

## Work

- Start from the user's goal and the business meaning already known. Keep a short requirements statement and material business rules where they help the AI and user agree on behavior. Ask about business policy that cannot safely be inferred.
- Build and revise directly. UI design, API design, diagrams, formal contracts, and other Meta-model artifacts may be omitted. The Meta-model describes available concepts; this Strategy does not require an instance of each.
- Existing Specs and chosen architecture still constrain the work. State consequential assumptions and choices to the user; do not present a prototype's implementation choice as an accepted requirement.
- Show the running prototype and describe the flows the user can try, the provisional choices, and known limitations. Record the user's feedback and decision in Current Work; [its Location](../metamodel/work/current-work.md#location) lists everything `work/` may hold, and nothing else goes there.

## Targets and verification

No Targets are selected or enforced by default, even if a stack lists candidate Targets. Consult a Target only when the user requests it or when it helps the immediate work; consulting one does not silently activate all its Outputs or Checks.

No verification step, `mde verify` run, Evidence Package, coverage report, or release gate is required for this Goal. Useful informal checks are welcome. State what was actually tried, and never label the prototype or an unrun check as verified. An explicit request to verify a particular scope may be carried out, but does not silently convert the whole Goal to guided work.

## Completing the Goal

Demonstrate the result and ask the user to judge whether it meets the Prototype Goal. Record that decision and the limitations in Work; do not manufacture an Evidence Package to close the Goal. If the next Goal is to build from the prototype, choose the [Guided](guided.md) or [Controlled](controlled.md) Strategy explicitly. Treat the prototype as a starting point: confirm which behavior is required, select the useful Targets, and decide the verification scope for the new Goal. Prototype code and decisions are not automatically approved Specs.
