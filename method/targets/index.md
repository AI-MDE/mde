# Targets

What good looks like for each kind of output, and how to check it. Each Target is compiled from the Features that impact it, with its checks in `verification/` and its audit concerns in `audit/`; [`catalogue.json`](catalogue.json) lists them. See the [README](README.md) for how a Target is compiled and how the Strategy uses it.

## Requirements and design

- [business-requirements](requirements/business-requirements.md) — requirements concepts and diagrams
- [architecture](design/architecture.md) — the architecture specification and code conformance
- [application-design](design/application-design.md) — design semantics, decisions, sample data, verifying requirements and design
- [ui-design](design/ui-design.md) — pages, patterns, the UI catalog, navigation
- [api-design](design/api-design.md) — operations and access, API contracts
- [persistence-design](design/persistence-design.md) — the data model, storage views, audit and locking design

## Building

- [api](app/api.md) — endpoints, contracts, the OpenAPI document
- [server](app/server.md) — source layout, runtime scripts, configuration, logging, base path
- [persistence](app/persistence.md) — migrations, seeds, repositories, proof against a real database
- [integration](app/integration.md) — external systems and data conversion
- [web-ui](app/web-ui.md) — built pages, the shell, login, development affordances
- [dev-setup](app/dev-setup.md) — the development environment and its readiness proof
- [run-app](app/run-app.md) — build and full regression run

## Proving and shipping

- [testing](app/testing.md) — scenarios, UI tests, captured output, reports, coverage
- [evidence](app/evidence.md) — the Evidence Package and its details
- [documentation](app/documentation.md) — guides and release notes
- [deployment](app/deployment.md) — deployment mechanisms and the production runtime

## The Method itself

- [method-change](method-change.md) — changing MDE's Method
