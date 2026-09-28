---
type: architecture
---

# UI Architecture

## Live application behavior

Production UI should operate against real application behavior and data rather than static mock datasets except in explicit prototypes or tests.

## Actions map to application operations

Actionable controls should invoke explicit application operations. Do not bury durable business rules only inside event handlers or page-local state.

## UI states

Pages and controls should account for meaningful states such as loading, empty, ready, validation failure, business rejection, authorization denial, concurrency conflict, and unexpected failure where applicable.

## Navigation

Navigation should be stable and intentional and should respect the application's deployment context.

## Reference display

Human-facing UI should normally display meaningful labels for referenced business objects rather than opaque storage identifiers.

## Governed values

Enumerations, allowed choices, statuses, and other governed values should come from authoritative business/application knowledge or interfaces, not be inconsistently duplicated across pages.

## Design consistency

Use a coherent design system or shared styling conventions. Reusable behavior and presentation should be implemented consistently across the application rather than forked per feature.

## Stable selectors

Where automated UI testing requires selectors, provide stable semantic selectors that do not depend on fragile styling or DOM position.

## UI implementation

Framework, rendering model, build tooling, source layout, and hosting model are project stack/configuration choices, not architecture requirements.

## UI design realization

Page specifications belong under the application's design specifications and should describe purpose, information, actions, states, and navigation without dictating unnecessary component-level implementation.

Pages may be composed from reusable panels/components. Inferred design should be persisted when it becomes an intentional application design decision.
