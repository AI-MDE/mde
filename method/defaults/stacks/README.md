# Stack Defaults

This folder contains reusable technology-stack presets that initiatives may select and resolve into Specs.

Stacks are implementation defaults, not architecture rules. Architecture remains technology-independent under `mde/method/defaults/architecture/`.

## Selection

Record the selected preset and its concrete choices in the application's Specs, following [Architecture](../../metamodel/architecture/README.md#resolve-selections-into-specs). For example, a selection of `web-default` resolves to its language, runtime, backend, API style, database, frontend, and build tools, with any application-specific overrides made explicit.

A preset identifier alone is a starting selection. Resolved Specs govern subsequent work; runtime configuration belongs in App. The root `mde.json` remains a locator. Later edits to this catalog do not automatically change an application's selected stack.

## Available presets

- `web-default.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, React, Vite.
- `web-pug.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, Pug.
- `cloudflare.yaml` — TypeScript-oriented Cloudflare deployment using Workers-compatible services.
- `nest-carbon.yaml` — TypeScript, Node.js, NestJS, REST/JSON, PostgreSQL, React with IBM Carbon Design System.

Keep this catalog small. Add a preset only when it represents a recurring project starting point.