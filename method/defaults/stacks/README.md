# Stack Defaults

This folder contains reusable technology-stack presets that projects may select in configuration.

Stacks are implementation defaults, not architecture rules. Architecture remains technology-independent under `mde/method/defaults/architecture/`.

## Selection

A project may select a preset in its configuration:

```yaml
stack: web-default
```

A project may override individual choices when needed:

```yaml
stack: web-default

stackOverrides:
  frontend: pug
```

The project's resolved configuration is authoritative for that project. Presets only provide convenient starting choices.

## Available presets

- `web-default.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, React, Vite.
- `web-pug.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, Pug.
- `cloudflare.yaml` — TypeScript-oriented Cloudflare deployment using Workers-compatible services.
- `nest-carbon.yaml` — TypeScript, Node.js, NestJS, REST/JSON, PostgreSQL, React with IBM Carbon Design System.

Keep this catalog small. Add a preset only when it represents a recurring project starting point.