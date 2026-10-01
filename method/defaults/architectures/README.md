# Architecture Defaults

This folder contains reusable, selectable architecture presets — a discrete, named starting choice for a project's application shape, distinct from `../architecture/`, which holds durable, technology-independent architecture *guidance* (the overview and its topic documents) that a preset here links to rather than repeats.

Architecture presets offer a named shape and point to candidate guidance. Selection alone neither adopts every guidance topic nor resolves the application's decisions.

## Selection

Record the chosen preset in the application's Specs, then resolve its relevant layers, dependency direction, constraints, and exceptions using [Architecture](../../metamodel/architecture/README.md#resolve-selections-into-specs). AI performs this resolution before dependent design or implementation treats those decisions as settled, subject to the selected Strategy.

The application's resolved Specs are authoritative. Source references document the origin of decisions; they do not import changing defaults. Keep architecture and stack settings out of the root `mde.json` locator.

## Preset shape

```yaml
name: mdex-application
description: One line shown in a picker.
default: true            # at most one preset should set this
layers:                  # the named layers/shape shown to the user
  - Application layer
  - ...
guidance: ../architecture/overview.md   # the durable guidance this preset is built on
```

## Available presets

- `mdex-application.yaml` — the default MDEX layering (Application, Repository, Services, API, UI), built on `../architecture/overview.md`.

Keep this catalog small. Add a preset only when it represents a recurring, genuinely distinct architectural shape — most projects should use `mdex-application`.
