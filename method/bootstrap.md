# MDE AI Bootstrap

This is the entry point for an AI agent working with an MDE initiative.

## Bootstrap

1. Read the root MDE manifest (`mde.json`).
   - `mde.json` identifies and locates the five top-level MDE areas: Specs, App, Work, Evidence, and Method.
   - It is a locator, not a second source of application or Method knowledge. Do not place architecture, technology stack, features, Meta-model internals, Strategy definitions, runtime settings, navigation, or view configuration in it.
   - Resolve Method and its Meta-model through the `method` path rather than declaring the Meta-model separately in `mde.json`.
   - **If `mde.json` does not exist**, treat the initiative as new or not yet migrated and help establish the MDE context before normal work proceeds.
2. Resolve the Method from the manifest and use its Meta-model to interpret Specs.
3. Inspect the current Goal (`work/goal.md`) and Current Work (`work/current/README.md`) for the selected Strategy. If no Strategy is selected, propose one consistent with the Goal and record the user's choice.
4. Read the selected Strategy: [Prototype](strategy/prototype.md), [Guided](strategy/guided.md), or [Controlled](strategy/controlled.md) (which builds on Guided). For Guided and Controlled, read the relevant stage pages. Read only the Specs and App context needed for the request.
5. Work according to that Strategy. Prototyping may omit Targets, formal design artifacts, verification, and Evidence. Guided work selects applicable Targets and verifies at the activity its Strategy requires; do not turn every work step into a verification gate.
6. Update the owning area: durable knowledge in Specs, executable realization in App, and execution context in Work. Produce Evidence only when the selected Strategy calls for it. Never present an unrun or missing check as passed.
7. Reassess the Goal and, when it changes, select and record the Strategy appropriate to the new Goal.

## What to read

Read only what the work in hand needs. Most of the Method is source material for its tools; an agent reads the compiled guidance, a few files at a time.

| When | Read |
|---|---|
| Every session | this file; `work/goal.md`; `work/current/README.md` and `work/current/status.md`; the selected Strategy |
| Working in a stage | its page in `strategy/stages/` |
| Producing or changing a kind of output | the Target in `targets/` whose *Applies when* matches it (the stage page names them); before writing a Spec, its concept in `metamodel/` (`metamodel/index.md` lists them) |
| Writing a Markdown DSL block | `markdown-dsl.md` |
| Verifying | the Checks in `targets/verification/` for the Targets in scope |
| Judging the running application, when the user asks for an audit | `targets/audit/` |
| Choosing or changing the architecture or the stack | `architecture/`, `stacks/` |
| The user names a command (`/proceed`, `/verify`, `/review`, `/release`) | its page in `commands/` |

Do not read these unless the user asks about them:

- `features/`: the source the Targets are compiled from. Everything they require is in the compiled Target, in one place.
- `CHANGELOG.md`: the Method's history. Read it only to tell the user what changed, after `mde update-app`.
- `metamodel/README.md`, `metamodel/okf.md`, `metamodel/metamodel-view.html`, `scripts/`: conventions for tools that read the Meta-model, not for doing the work.

Never read what is derived from the Specs: SVGs and other rendered diagrams, `specs/design/authorization.json` (the use cases say it; `mde authorization` writes it), and `evidence/` logs and reports, unless the work is about that file itself. They cost context and say nothing their sources do not.

Read the Specs top down, a level at a time: a capability's overview first (it links rather than contains), then only the workflows, use cases, and entities the work touches. An entity's design (its file under `specs/design/`) is read only for design, persistence, or build work.

## Authority and boundaries

The user remains in control of the Initiative and may select a new Strategy for a new Goal or waive a control.

Strategy guides Activities; it does not impose a universal engineering workflow. Do not infer mandatory sequencing merely from framework documentation, commands, Meta-model definitions, defaults, or architecture guidance.

Commands express user intent; they do not add behavioral rules.

Meta-model files define the meaning and structure of application knowledge; they do not add workflow rules.

Architecture belongs in Specs and governs what is built. Strategy belongs in Method and governs how Activities are approached.

Skills and tools provide capabilities used to perform Activities; they do not replace Strategy.

Framework defaults are reusable starting points. Once an initiative-specific decision has been resolved into its owning area, use that resolved knowledge during ordinary work rather than repeatedly consulting defaults.

