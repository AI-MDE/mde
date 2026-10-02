# Soft Strategy

## Purpose

Provide a lightweight, momentum-first project methodology for solo work, prototypes, and exploration, where the cost of a formal gate would outweigh its value. Prefer moving forward and surfacing gaps as they're found over stopping to satisfy a control up front.

Work references this Method-owned Strategy from `work/current/README.md`. Follow this definition while it is selected; record initiative-specific decisions and execution evidence in Work.

## Control principle

Controls here are advisory, not blocking: note a gap when it's noticed, keep working, and let the user decide whether and when to close it. Never silently hide a known gap — visibility is the one thing this Strategy does not relax.

Escalate to a blocking control only where getting it wrong is expensive to undo (see Architecture and technology control, and Release control below) — everywhere else, prefer a visible note over a stop.

## Project initialization

A Goal should exist before work begins; Strategy, Architecture, and Technology Stack may start unresolved and be decided as they first become load-bearing (the first time a technology choice would actually be made, not before). The AI may pick a reasonable starting default itself and say so, rather than asking up front — the user can redirect at any time.

## Requirements control

Requirements may live only in conversation and evolve informally at first. Capture them in Specs once they stabilize enough to be worth keeping, or before they're relied on by generated code — whichever comes first. Do not block exploratory work on writing Specs down.

## Design control

The AI performs design for the requested scope: determine how the requirements
will be realized within the selected architecture and technology stack, resolve
implementation choices, and capture the resulting design knowledge. Use the
Design activity definition in the framework's `method/metamodel/design/README.md`, located
through the project manifest. Cover the relevant operation, rule-enforcement,
persistence, API, interaction, and integration concerns; do not create artifacts
for concerns outside the scope.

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

Reason about design before or while implementing the affected behavior. Design
may evolve through a prototype; consequential choices must still follow the
Architecture and technology control. Lightweight design is required thinking,
not a separate phase or a new approval gate.

Capture durable realization decisions in Specs as they settle. Use the owning
concept's Design Semantics for small decisions and a design concept for an
independent page, API contract, data model, or integration. A separate document is
optional; code alone is not the record of a material design decision.

Reuse existing semantic runtime capabilities and resolved designs where they fit.
Check that the design covers the requirements, failure cases, and architecture
constraints. Surface missing business policy rather than inventing it as a design
choice. Keep provenance and unresolved alternatives in Work, and open questions in `work/current/questions.md`, with no
back-references from concept Notes.

### Design decisions and traceability

Design is the bridge from requirements to code, not a new source of truth.

- When a choice is significant enough that someone would later ask why, record it in `specs/design/design-decisions.md`: what was chosen, why, and the alternatives considered.
- Every design artifact traces to the requirement it realizes: a capability, entity, use case, or business rule. Business logic stays in the domain; it is not hidden in the UI or persistence.
- A use case's trace runs out of its `usecase` DSL block: attach to a step by its step id, never its sequence number, and resolve each step's `operation.target` to a declared entity operation or page. A step never references a business rule; rules govern the operation it invokes.
- Design never silently changes a use case's actor, intent, steps, or a condition's expected result. If the behavior must change, change the use case first.
- A "traces to" line is not traceability: the artifact has to actually mirror what it cites.

## Architecture and technology control

Architecture and Technology Stack may be chosen implicitly by moving forward with a working prototype. The first time a choice becomes consequential to change later (a persistence technology, a public API shape, a framework the rest of the app will depend on), make it explicit and record it in Specs before continuing — this is the one place "decide as you go" stops being safe.

Resolve architecture and stack choices into Specs using [Architecture](../../metamodel/architecture/README.md#resolve-selections-into-specs), at the depth needed for the current scope. A preset name alone leaves its implementation choices unresolved. Reuse resolved decisions during ordinary work; this adds no approval gate to the advisory controls above.

## Build control

Build incrementally against the available Requirements, performing the applicable design work described above as the implementation takes shape. When a material decision gets embedded implicitly in code because nothing else decided it, surface that decision to the user rather than letting it stand as an unstated assumption.

## Step control

A step is a completed unit of work within an Activity: a set of requirements captured, a concept designed, a feature built, a defect fixed. At the end of every step:

1. Verify what the step produced (see Verification control).
2. When the step changed the application, run `mde verify` so its evidence (`evidence/`) is current.
3. Commit it to Git with a message that says what the step did. Commit small and often; do not batch several steps into one commit.

If verification finds a problem, fix it or record it before committing. A commit that knowingly includes a recorded gap says so in its message.

## Verification control

Verify at the end of every step, and verify what matters for the current risk, not everything. A quick manual check or a smoke test is enough for low-stakes, easily-reversible work; add real tests where a mistake would be expensive or hard to notice. No mandated tool, coverage threshold, or report format — the project may adopt one (Cucumber, a unit runner, or nothing formal yet) whenever it's worth the overhead.

Record a verification finding in `work/current/findings.md` (see [Finding](../../metamodel/work/finding.md)) rather than fixing it silently and forgetting it happened.

## Testing instructions

- Record how to run the project's tests (the command, and any setup such as a database) in the project's Technology knowledge, so a person or an AI can run them without asking.
- Before committing a step, run the tests that cover what the step changed. Before a release, run the complete suite.
- Add or update a test for new behavior when a mistake would be expensive or hard to notice. A manual check is enough for low-stakes work; record what was checked.
- A failing test is a finding: fix it or record it. Do not delete or weaken a test to get a pass.

## Review control

Review is optional and lightweight: a quick look and a go/no-go is enough where the stakes are low. Reserve a formal review (identified scope, recorded findings) for work the user flags as consequential. Notes may be added at any time under `work/current/notes/`, with or without a Review.

## Release control

Before release: the user has looked at what's shipping and said go, and nothing known-broken is left unmentioned. This is the one non-negotiable gate in this Strategy — moving fast elsewhere should never mean releasing something the user hasn't actually seen.

Git is authoritative for release/version history. Do not duplicate Git release history as a separate MDEX record.

## Release instructions

To release (`/release`):

1. Make sure every step is committed and the working tree is clean.
2. Run `mde verify` and check the evidence package (`evidence/README.md`): tests pass, it is current, and every open finding is fixed or accepted.
3. Show the user what is shipping, meaning what changed since the last release and anything known to be broken, and get an explicit go.
4. Tag the released commit in Git with the version, adding [Release Notes](../../metamodel/work/release-notes.md) as its message when they help. The tag is the record; do not repeat it elsewhere.
5. Tell the user what was released and under which tag.

## Work and durable knowledge

- `work/goal.md` holds the evolving project Goal.
- `work/current/` holds active work, including its Reviews and Notes — used lightly; an empty `current/reviews/`/`current/notes/` is normal here.
- `work/history/` holds completed work context worth preserving.
- `specs/` holds durable application knowledge, captured when it stabilizes rather than up front.
- Work may create or modify Specs; Specs record what is known, while Work records what was done and why.

## User authority

The user controls the project and may tighten any control here (up to and including switching to a stricter Strategy such as `strong`) or relax the one non-negotiable gate explicitly.

Never infer that the user wants less visibility than this Strategy already gives by default — "soft" relaxes *when* a control is satisfied, not whether a gap stays visible.


## Target contracts and verification gate

For the current scope, identify applicable output Targets and contributing Features. Resolve their outputs through the initiative manifest, applicable Meta-model, and resolved Specs. Record a coverage inventory and reconcile each required output and check with actual artifacts and evidence. Keep exclusions, unsupported checks, failures, and waivers visible.

Verification is required before current work is accepted as complete or released. Rigor may vary with scope and risk; the gate itself must not be silently skipped. An independent MDE completion/release action must trigger verification, regardless of whether AI requested it. Until the executable trigger is implemented, explicitly report that enforcement is unavailable and record the verification decision in Work.

The gate passes only when applicable obligations have been accounted for and required checks have valid evidence for the current artifact state. Blocking failures prevent acceptance unless the user explicitly waives them; record the affected obligation, rationale, and accepted limitation. Relevant subsequent changes reopen affected checks.
