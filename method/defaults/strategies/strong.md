# Strong Strategy

## Purpose

Provide a stringent, specification-driven project methodology for teams that want explicit control, review, traceability, and verification before consequential work proceeds.

Work references this Method-owned Strategy from `work/current/README.md`. Follow this definition while it is selected; record initiative-specific decisions and execution evidence in Work.

## Control principle

Activities are not a fixed linear workflow. Work may iterate, revisit earlier knowledge, or change direction.

Controls apply when an activity is attempted. If a required condition is not satisfied, do not silently bypass it. Identify the missing condition and help the user resolve it. The user may explicitly waive a condition; record the waiver with the current work.

## Project initialization

Before implementation work begins, require explicit user selection or confirmation of:

- project Goal;
- this project Strategy;
- application Architecture; and
- Technology Stack.

Framework defaults may be proposed during selection, but a default is not an approved project decision until the user confirms it.

Once Architecture and Technology Stack are selected, resolve the applicable preset guidance and concrete technology choices into project Specs as described in [Architecture](../../metamodel/architecture/README.md#resolve-selections-into-specs). A preset name alone is not a resolved specification. Use the resolved Specs during ordinary work; revisit defaults only for a missing decision or requested change. Existing explicit user confirmations remain valid; do not ask again merely because the selection is being recorded in detail.

## Requirements control

Before requirements are treated as ready for dependent design or implementation:

- relevant requirements are captured in Specs;
- material unresolved questions are visible in `work/current/questions.md`; and
- the user has reviewed or explicitly accepted the requirements for the intended scope.

Requirements may continue to evolve after work proceeds.

## Design control

The AI performs design for the requested scope: determine how the requirements
will be realized within the selected architecture and technology stack, resolve
implementation choices, and capture the resulting design knowledge. Use the
Design activity definition in the framework's `method/metamodel/design/README.md`, located
through the project manifest. Address the relevant operation, rule-enforcement,
persistence, API, interaction, and integration concerns. Reuse existing semantic
runtime capabilities and resolved designs where they fit.

Check requirement coverage, normal and failure behavior, consistency between
contracts, and architecture conformance. Surface missing business policy rather
than inventing it as a design choice. Record selected realizations in Specs and
provenance and unresolved alternatives in Work, and open questions in `work/current/questions.md`, with no back-references
from concept Notes.

For each aspect required by the scoped requirements, design how it is
implemented in the selected runtime or stack, following Aspect realization in
the design meta-model. Inspect actual support and declaration-to-execution wiring;
do not equate catalog membership with implementation. Reuse a suitable shared
mechanism or specify the missing implementation, its configuration, enforcement
points, and verification scenarios. Keep implementation gaps and support evidence
in Work; the selected realization belongs in Specs.

Generate or update representative fictional sample data as part of design for
the requested scope, following the Sample data definition in the design meta-model.
Provide actual connected records and a way for the user to view them; wire them
into the prototype's existing load/reset mechanism when one exists. Include normal
and boundary examples and keep rejection inputs separate from valid demo records.
Use the project's configured sample/seed location, keep loading repeatable and
separate from operational data, and keep samples aligned with model changes.
Do not defer creating the samples until a database or UI is available. This is a
design deliverable, not a separate approval gate.

Before implementation of a concept:

- relevant requirements exist;
- required design meaning for that concept has been captured, either by augmenting its owning specification or by creating an appropriate design concept;
- consequential design decisions are explicit; and
- the user has reviewed or explicitly accepted the design for the intended scope.

Design does not require a separate document when the design belongs naturally to an existing concept.

### Design decisions and traceability

Design is the bridge from requirements to code, not a new source of truth.

- Record each significant design choice in `specs/design/design-decisions.md`: what was chosen, why, and the alternatives considered. A pattern in the code traces back to a decision there; it does not appear unexplained.
- Every design artifact (page, API contract, data model, integration, decision) traces to the requirement it realizes: a capability, entity, use case, or business rule. Design entities match the business entities they implement. Business logic stays in the domain; it is not hidden in the UI or persistence.
- A use case's trace runs out of its `usecase` DSL block. Attach to a step by its **step id**, never its sequence number, which shifts when a step is inserted. Resolve each step's `operation.target` to a declared entity operation or page. A step never references a business rule; rules govern the operation it invokes, and rule coverage comes from execution evidence.
- Design may resolve references and add each condition's test layers, but never silently changes a use case's actor, intent, steps, or a condition's situation or expected result. If the behavior must change, change the use case first.
- A "traces to" line is not traceability. When design is reviewed, check that each artifact actually mirrors what it cites (names, fields, operations, behavior), that every in-scope requirement has a design counterpart, and that logic is in the right layer. Report the design as grounded, or name the drift.

## Architecture and technology control

Before application setup or implementation:

- application Architecture is explicitly selected or confirmed and recorded in the project Specs;
- Technology Stack is explicitly selected or confirmed and recorded in the project Specs; and
- implementation follows those resolved project decisions.

Do not silently choose or replace a framework, language, database, UI framework, runtime, deployment platform, or other consequential technology choice.

## Build control

Before building or generating application functionality for a scope:

- applicable requirements have passed the Requirements control;
- applicable design has passed the Design control;
- Architecture is resolved;
- Technology Stack is resolved; and
- material unresolved decisions that would otherwise be embedded implicitly in code are surfaced to the user.

Generated or modified implementation must remain consistent with the applicable Specs.

## Step control

A step is a completed unit of work within an Activity: a set of requirements captured, a concept designed, a feature built, a defect fixed. At the end of every step:

1. Verify what the step produced (see Verification control), and record the evidence in `evidence/` (run `mde verify` for the generated parts).
2. Commit it to Git with a message that says what the step did and which Specs or concepts it touched. Commit each step separately; do not batch steps into one commit.

Do not commit a step as complete while its verification is failing or missing. If the user explicitly waives this, record the waiver with the current work and say so in the commit message.

## Verification control

Verify the result at the end of every step.

Before verification:

- the verification target is identified;
- expected behavior or acceptance evidence is known; and
- an artifact or running result exists to verify where applicable.

Record material verification findings in `work/current/findings.md` (see [Finding](../../metamodel/work/finding.md)) and resolve failures in the concept or implementation that owns the issue rather than hiding the failure with compensating metadata.

### Testing instructions

- Document the command that runs each test category and the command that runs the complete suite, including any setup such as a database. Record them in the project's Technology Specs so a person or an AI can run them without asking.
- At the end of every step, run the tests that cover the step's scope. Before a release, run the complete suite and keep its reports.
- A failing, skipped, or missing required test is a finding: fix it or record it. Do not delete, skip, or weaken a test to get a pass.

### Behavioral testing (Cucumber)

Write use-case, business-rule, and acceptance scenarios as Gherkin `.feature` files executed by Cucumber. Use semantic traceability tags (for example `@assign-employee-to-project` or `@allocation-cap`) mapped to specification paths. Keep internal unit tests in the selected unit runner; avoid duplicating the same behavioral scenarios in both.

Produce a Cucumber HTML report for each applicable category, under `evidence/tests/`, linked from the [Evidence Package](../../metamodel/evidence/evidence-package.md). Provide documented commands for each category and the complete suite; npm scripts are one option for Node.js projects.

When coverage is required by this Strategy or the project, preserve machine-readable and human-readable coverage reports under `evidence/coverage/`.

Capture a screenshot at the end of each UI scenario, pass or fail, and at the point of failure when available. Store screenshots under `evidence/tests/screenshots/` with scenario-identifying filenames. Report failures to capture required evidence.

A project may substitute a different behavioral-testing tool; record the substitution and its equivalent evidence expectations explicitly rather than silently dropping this section's requirements.

## Review control

A formal review requires:

- an identified review scope;
- reviewable artifacts or results;
- relevant verification evidence when the reviewed work requires verification; and
- findings, feedback, and decisions recorded under `work/current/reviews/`.

Notes made during current work belong under `work/current/notes/` and may reference a Review.

If review sends the work back for changes, make the changes, re-run the controls affected by those changes, and review again as appropriate.

## Release control

Before release:

- required verification for the release scope is complete;
- required review is complete;
- blocking findings are resolved or explicitly accepted by the user; and
- current work is consistent with the project Goal and applicable Specs.

Git is authoritative for release/version history. Do not duplicate Git release history as a separate MDEX record.

## Release instructions

To release (`/release`):

1. Make sure every step is committed and the working tree is clean.
2. Check the release controls above against the applicable Specs and the verification evidence, and make any gap visible to the user.
3. Run `mde verify` and confirm the evidence package (`evidence/README.md`) is current and every check passed: tests, test and code coverage, the architecture review, and the guides in the App area's `docs/`.
4. Confirm the required review is complete and that blocking findings are resolved or explicitly accepted by the user.
5. Get the user's explicit go for the release scope. Never infer it.
6. Tag the released commit in Git with the version. The [Release Notes](../../metamodel/work/release-notes.md) prepared in `work/current/release-notes.md` become the tag's message. The tag is the record; do not repeat it elsewhere.
7. Tell the user what was released and under which tag. Completed Current Work that is worth keeping may then be preserved under `work/history/`.

## Work and durable knowledge

- `work/goal.md` holds the evolving project Goal.
- `work/current/` holds active work, including its Reviews and Notes.
- `work/history/` holds completed work context worth preserving.
- `specs/` holds durable application knowledge.
- Work may create or modify Specs; Specs record what is known, while Work records what was done and why.

## User authority

The user controls the project and may explicitly waive a control or change this Strategy.

Never infer a waiver from silence, urgency, or the ability to continue technically. Make the missing control visible and obtain explicit direction.

Do not weaken this Strategy by importing behavior from other framework strategies or defaults.

## Target contracts and verification gate

For the current scope, identify applicable output Targets and contributing Features. Resolve their outputs through the initiative manifest, applicable Meta-model, and resolved Specs. Record a coverage inventory and reconcile each required output and check with actual artifacts and evidence. Keep exclusions, unsupported checks, failures, and waivers visible.

Verification is required before current work is accepted as complete or released. Rigor may vary with scope and risk; the gate itself must not be silently skipped. An independent MDE completion/release action must trigger verification, regardless of whether AI requested it. Until the executable trigger is implemented, explicitly report that enforcement is unavailable and record the verification decision in Work.

The gate passes only when applicable obligations have been accounted for and required checks have valid evidence for the current artifact state. Blocking failures prevent acceptance unless the user explicitly waives them; record the affected obligation, rationale, and accepted limitation. Relevant subsequent changes reopen affected checks.
