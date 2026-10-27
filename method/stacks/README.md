# Stacks

This folder contains reusable technology-stack presets that initiatives may select and resolve into Specs.

Stacks are implementation defaults, not architecture rules. Architecture remains technology-independent under [`architecture/`](../architecture/README.md).

## Selection

Record the selected preset, its concrete choices, and its Targets in scope in the application's Specs, following the [architecture Target](../features/architecture/resolve-selections-into-specs.md). For example, a selection of `web-default` resolves to its language, runtime, backend, API style, database, frontend, and build tools, with any application-specific overrides made explicit.

A preset identifier alone is a starting selection. Resolved Specs govern subsequent work; runtime configuration belongs in App. The root `mde.json` remains a locator. Later edits to this catalog do not automatically change an application's selected stack.

## Available presets

- `mde-runtime.yaml` — a prototype on the MDE runtime: the entity specs run against JSON data, no backend code or database; optional React pages calling the runtime's API. The [Prototyping Strategy](../strategy/prototype.md)'s stack; the build later selects one of the full stacks below, and the prototype's pages carry over to it.
- `web-default.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, React, Vite.
- `web-pug.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, Pug.
- `cloudflare.yaml` — TypeScript-oriented Cloudflare deployment using Workers-compatible services.
- `nest-carbon.yaml` — TypeScript, Node.js, NestJS, REST/JSON, PostgreSQL, React with IBM Carbon Design System.
- `rust-loco.yaml` — Rust, Loco (Axum + SeaORM), REST/JSON, PostgreSQL, React; generated business rules remain ordinary compiled Rust code, with no MDEX runtime dependency.

Each preset also names its `auth` mechanism ([authentication](../architecture/domain-and-access.md#authentication): `mde-auth` is `@ai-mde/auth`), and its `features:`, the optional Features a shared package realizes on that stack (the MDE runtime realizes most of the data Features; `@ai-mde/auth` realizes `user-account` on every Node stack). The Rust Loco preset uses Loco authentication rather than `@ai-mde/auth`; application-specific authorization must be generated and verified. Every other optional Feature an application applies is realized in its own code, from the Feature's description, and proven by the scenarios its promises ask for.

Each preset ends with `targets:`, the [Targets](../targets/README.md) in scope for an application on that stack. The application records them with its resolved stack and may drop what it does not use (for example `web-ui` for a service with no interface); each stage chooses from them.

A stack may come with a UI profile, a short page the UI Targets defer to for component behavior and visual tokens: [Carbon](carbon-ui.md) for `ui: carbon`.

Keep this catalog small. Add a preset only when it represents a recurring project starting point.