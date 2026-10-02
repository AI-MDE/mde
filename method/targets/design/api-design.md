---
type: target
id: api-design
title: API design
---

# API design

What a good API design looks like, and how to check it: a capability's operations, the access that governs them, and the standard root operations, as the design the real API is built from. Its shape is defined by the [Entity](../../metamodel/requirements/entity.md) operations and, for operations exposed to outside consumers, the [API Contract](../../metamodel/design/api-contract.md); the built API is checked by the [API](../app/api.md) Target.

## Applies when

- the work designs a capability's operations or the access that governs them;
- the work exposes an operation to an outside consumer.

## Governs

Entity operations and their access, as designed; [API Contract](../../metamodel/design/api-contract.md).

## Outputs

| Output | Where | When |
|---|---|---|
| Operations and access | on each entity (`## Operations`, access per operation) | per entity |
| API Contract | `specs/design/api/<contract>.md` | for an operation exposed to an outside consumer |

## Features

Compiled from the Features that impact this Target (`impacts: [api-design]`). Apply each one's *Impact on api-design* section and its Checks to the outputs in scope.

- [Business transaction analysis](../../features/business-requirements/business-transaction-analysis.md): Confirm that a use case expresses a real business objective and a coherent business interaction rather than a generic record operation.

## Rules

- There is no design-time endpoint table. Operations are declared on the entity, access on each operation (roles and scope), and each operation is invoked by a use-case step (the `target` of its operation). The HTTP contract (endpoints, request and response shapes, status codes) is generated last, from the real routes, by the API Target.
- For each operation, design the exposed semantic operation, its inputs and outputs, validation, error mapping, and how its authorization is enforced, on the owning concept's Design Semantics.
- An API Contract is written only when an outside consumer depends on an operation's interaction contract (an integration partner, a public API); it then states consumers, request, response, validation, errors, and authorization, and traces to the entity operations and use cases behind it.

## Checks

- Does every operation a use case invokes exist on its entity, with its access declared?
- Are inputs, outputs, validation, error mapping, and authorization enforcement designed for each operation in scope?
- Does each API Contract trace to the entity operations and use cases behind it, and agree with them?
