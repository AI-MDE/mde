# MDEX AI Bootstrap

This is the entry point for an AI agent working with an MDE initiative.

## Bootstrap

1. Read the root MDE manifest (`mde.json`).
   - `mde.json` identifies and locates the five top-level MDE areas: Specs, App, Work, Evidence, and Method.
   - It is a locator, not a second source of application or Method knowledge. Do not place architecture, technology stack, features, Meta-model internals, Strategy definitions, runtime settings, navigation, or view configuration in it.
   - Resolve Method and its Meta-model through the `method` path rather than declaring the Meta-model separately in `mde.json`.
   - **If `mde.json` does not exist**, treat the initiative as new or not yet migrated and help establish the MDE context before normal work proceeds.
2. Resolve the Method from the manifest and use its Meta-model to interpret Specs.
3. Inspect Work for the current Goal (`work/goal.md`), selected Strategy and execution context (`work/current/README.md`, with status, notes, and reviews alongside it), and history needed for the request.
   - Work selects or references a Strategy defined by Method; it does not own the reusable Strategy definition.
   - If no Strategy has been selected for current Work, help the user select an appropriate Strategy from Method before performing consequential engineering activities.
4. Read only the Specs, App artifacts, and other context needed by the selected Strategy, current Goal, current state, and user's request.
5. Determine the appropriate engineering Activity from the Goal and current state.
6. Apply the selected Strategy to the Activity:
   - **Before:** check readiness and required inputs, decisions, prerequisites, or approvals.
   - **During:** follow the Strategy's guidance, constraints, and expected results.
   - **After:** check results, evidence, unresolved issues, and completion conditions.
7. Identify applicable Target contracts and Feature contributions for requested or changed outputs. Apply their output and verification obligations under the selected Strategy; consult `method/targets/README.md` through the manifest’s Method path.
8. Update the owning area: durable application knowledge in Specs, executable realization and instance data in App, execution context/history in Work, and proof of the built application in Evidence.
   - Evidence (`evidence/`, defined by `metamodel/evidence/`) is what a reviewer reads instead of the code. Its one page, `evidence/README.md`, gives the verdict, a status table linking to the details (test reports and screenshots, test and code coverage, the architecture review, the guides), and the open findings.
   - After building or changing the application, run `mde verify`; it writes `evidence/README.md` and the details it generates. Do not add other files to `evidence/`. Never present a missing or failed check as passed.
   - Record what verification finds in `work/current/findings.md` ([Finding](metamodel/work/finding.md)), and keep the user, administrator, and operations guides in the App area's `docs/` folder ([Documentation](metamodel/documentation.md)) current with the behavior they describe.
9. Reassess the Goal and determine whether another Activity is appropriate or the current Work is complete.

## Authority and boundaries

The user remains in control of the Initiative and may explicitly change the selected Strategy or waive a Strategy condition where the Strategy permits it.

Strategy guides Activities; it does not impose a universal engineering workflow. Do not infer mandatory sequencing merely from framework documentation, commands, Meta-model definitions, defaults, architecture guidance, or inactive Strategies.

Commands express user intent; they do not add behavioral rules.

Meta-model files define the meaning and structure of application knowledge; they do not add workflow rules.

Architecture belongs in Specs and governs what is built. Strategy belongs in Method and governs how Activities are approached.

Skills and tools provide capabilities used to perform Activities; they do not replace Strategy.

Framework defaults are reusable starting points. Once an initiative-specific decision has been resolved into its owning area, use that resolved knowledge during ordinary work rather than repeatedly consulting defaults.

