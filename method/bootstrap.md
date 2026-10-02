# MDEX AI Bootstrap

This is the entry point for an AI agent working with an MDE initiative.

## Bootstrap

1. Read the root MDE manifest (`mde.json`).
   - `mde.json` identifies and locates the five top-level MDE areas: Specs, App, Work, Evidence, and Method.
   - It is a locator, not a second source of application or Method knowledge. Do not place architecture, technology stack, features, Meta-model internals, Strategy definitions, runtime settings, navigation, or view configuration in it.
   - Resolve Method and its Meta-model through the `method` path rather than declaring the Meta-model separately in `mde.json`.
   - **If `mde.json` does not exist**, treat the initiative as new or not yet migrated and help establish the MDE context before normal work proceeds.
2. Resolve the Method from the manifest and use its Meta-model to interpret Specs.
3. Inspect Work for the current Goal (`work/goal.md`), the Strategy's rigor and the execution context (`work/current/README.md`, with status, questions, findings, notes, and reviews alongside it), and history needed for the request.
   - The Strategy is Method's (`method/strategy/`); Work records only its rigor, `soft` or `strong`.
   - If no rigor has been chosen, help the user choose one before consequential engineering work.
4. Read the [Strategy](strategy/README.md) in full, then the stage file for the work at hand. Read only the Specs, App artifacts, and other context the work needs.
5. Determine the stage and the step from the Goal, the current state, and the user's request.
6. Run the step as the Strategy's step loop says: take the applicable [Targets](targets/README.md) from those in scope, follow them and the stage's control, check their checks, run `mde verify`, record findings, commit.
7. Update the owning area: durable application knowledge in Specs, executable realization and instance data in App, execution context/history in Work, and proof of the built application in Evidence.
   - Evidence (`evidence/`, defined by `metamodel/evidence/`) is what a reviewer reads instead of the code. Its one page, `evidence/README.md`, gives the verdict, a status table linking to the details (test reports and screenshots, test and code coverage, the architecture review, the guides), and the open findings.
   - After building or changing the application, run `mde verify`; it writes `evidence/README.md` and the details it generates. Do not add other files to `evidence/`. Never present a missing or failed check as passed.
   - Record what verification finds in `work/current/findings.md` ([Finding](metamodel/work/finding.md)), and keep the user, administrator, and operations guides in the App area's `docs/` folder ([Documentation](metamodel/documentation.md)) current with the behavior they describe.
8. Reassess the Goal and determine whether another step is appropriate or the current Work is complete.

## Authority and boundaries

The user remains in control of the Initiative and may explicitly change the Strategy's rigor or waive one of its controls.

Strategy guides Activities; it does not impose a universal engineering workflow. Do not infer mandatory sequencing merely from framework documentation, commands, Meta-model definitions, defaults, or architecture guidance.

Commands express user intent; they do not add behavioral rules.

Meta-model files define the meaning and structure of application knowledge; they do not add workflow rules.

Architecture belongs in Specs and governs what is built. Strategy belongs in Method and governs how Activities are approached.

Skills and tools provide capabilities used to perform Activities; they do not replace Strategy.

Framework defaults are reusable starting points. Once an initiative-specific decision has been resolved into its owning area, use that resolved knowledge during ordinary work rather than repeatedly consulting defaults.

