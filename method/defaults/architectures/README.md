# Architecture Defaults

This folder contains reusable, selectable architecture presets — a discrete, named starting choice for a project's application shape, distinct from `../architecture/`, which holds durable, technology-independent architecture *guidance* (the overview and its topic documents) that a preset here links to rather than repeats.

Architecture presets are implementation-shape defaults, not a substitute for reading the guidance under `../architecture/`. Selecting a preset does not exempt a project from that guidance; it records which named shape the project starts from.

## Selection

A project may select a preset in its configuration:

```yaml
architecture: mdex-application
```

The project's resolved configuration and its own `specs/architecture/` are authoritative for that project. Presets only provide a convenient, named starting point.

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
