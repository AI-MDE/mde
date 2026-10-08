# Backend

Building the server side on the skeleton: the API, business logic, persistence, and integrations, following the resolved Architecture and stack. A stage of the [Guided](../guided.md) and [Controlled](../controlled.md) Strategies.

**Targets:** [API](../../targets/app/api.md), [persistence](../../targets/app/persistence.md), [server](../../targets/app/server.md), [integration](../../targets/app/integration.md).

## Control

Build against the Specs. The code stays consistent with them, and when a material decision would otherwise be made implicitly in code, surface it to the user instead of leaving it as an unstated assumption.

Build incrementally against the requirements available, doing the design as the implementation takes shape.

**An operation is done only when it is proven.** Each entity operation, use case, and business rule built in this stage, in every Strategy, comes with a passing scenario in the Test Vocabulary; each create, update, and delete with a check of what was stored, read from the database itself; and the architecture and interaction diagrams stay current with what is built ([Testing](testing.md)).

**Controlled:** before building a scope, its requirements and design have passed their controls, the Architecture and stack are resolved, and open decisions that code would otherwise embed have been put to the user.
