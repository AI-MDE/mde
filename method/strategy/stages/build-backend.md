# Backend

Building the server side on the skeleton: the API, business logic, persistence, and integrations, following the resolved Architecture and stack. A stage of the [Guided](../guided.md) and [Controlled](../controlled.md) Strategies.

**Targets:** [API](../../targets/app/api.md), [persistence](../../targets/app/persistence.md), [server](../../targets/app/server.md), [integration](../../targets/app/integration.md).

## Control

Build against the Specs. The code stays consistent with them, and when a material decision would otherwise be made implicitly in code, surface it to the user instead of leaving it as an unstated assumption.

Build incrementally against the requirements available, doing the design as the implementation takes shape.

**The shared implementations first.** Before the entities' code, build the shared implementation of each Feature the design applies to the scope that the stack does not provide, where the architecture says they live ([Engineering for reuse](../../features/server/engineering-for-reuse.md)): error responses, validation, audit, locking, events, authorization, as the scope needs them. Each is proven by its Feature's promises before an entity relies on it. Only what the design applies: a Feature a later capability brings is built first within that capability, never ahead of a need.

**An operation is done only when it is proven.** What an operation built here must prove is the [Testing baseline](../../targets/app/testing.md#baseline) (Behavior, API, Persistence, Artifacts, as they apply). It is built against the scenarios Design wrote, its step adapters and its other tests written with it, in every Strategy that keeps the Testing Target; it is done when they pass.

**Controlled:** before building a scope, its requirements and design have passed their controls, the Architecture and stack are resolved, and open decisions that code would otherwise embed have been put to the user.

## Verify in the loop

As each Target of this stage is produced or changed, verify it yourself in the loop: `mde verify --current`, fix what it reports, and verify again until it passes ([How a stage runs](../guided.md#how-a-stage-runs)). Run it yourself, as part of the stage; never ask the user to. Report the stage only when its Targets pass, or with the Finding a repeated failure left.
