# Build: backend

Building the server side: the API, business logic, persistence, and integrations, following the resolved Architecture and stack. Part of the [Strategy](README.md).

**Targets:** [API](../targets/app/api.md), [persistence](../targets/app/persistence.md), [server](../targets/app/server.md), [integration](../targets/app/integration.md), [dev setup](../targets/app/dev-setup.md), [run app](../targets/app/run-app.md).

## Control

Build against the Specs. The code stays consistent with them, and when a material decision would otherwise be made implicitly in code, surface it to the user instead of leaving it as an unstated assumption. Declare the application's `mde:build` and `mde:test` scripts so `mde verify` can run them.

- **soft** — Build incrementally against the requirements available, doing the design as the implementation takes shape.
- **strong** — Before building a scope: its requirements and design have passed their controls, the Architecture and stack are resolved, and open decisions that code would otherwise embed have been put to the user.
