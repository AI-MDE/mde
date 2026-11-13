# Docs

The application's documentation: the user guides in the App area's `docs/`, and the user guide sections of the use cases, kept in step with what is built. A stage of the [Guided](../guided.md) Strategy.

**Targets:** [documentation](../../targets/app/documentation.md).

## Control

Documentation describes what the application does now: when a page or a use case changes, the guides that describe it change with it (see [Documentation](../../metamodel/documentation.md)). Write for the application's users, not about the Method.

Before a release, the guides match what ships.

## Verify

Verify the stage's work once it is written, not after each file: `mde verify --current`, fix everything it reports, and verify once more ([How a stage runs](../guided.md#how-a-stage-runs), step 4). Run it yourself, as part of the stage; never ask the user to. Report the stage only when its Targets pass, or with the Finding a repeated failure left.
