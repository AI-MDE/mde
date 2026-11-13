---
title: Guided
description: Build the application, stage by stage. Each piece of work is verified once it is written, and the whole as each stage completes; the Targets later stages build on are audited as their stage completes, the rest when the Goal is claimed. Releases are verified.
order: 2
targets: architecture
verification: staged
---

# Guided Strategy

The Method's one Strategy for building the application; [Prototype](prototype.md) is for a Goal that shows the application before it is built. Work through the stages, keep known gaps visible, and decide as you go: when a control is not met, say what is missing and keep working. How closely the user follows is the command they use, not a Strategy: [`mde proceed`](../commands/proceed.md) stops for their approval after each stage, [`mde go`](../commands/go.md) goes on to the Goal, taking the defaults and recording them. The agent verifies each Target it builds as it goes (generate, verify, fix), running `mde verify --current` itself, and verifies and audits the whole when [Verify and audit](#verify-and-audit) says. Three things never relax: the Architecture and stack are confirmed by the user before the skeleton is built on them, a consequential technology choice is made explicit before it becomes costly to change, and nothing is released that is not verified and that the user has not seen.

**The testing baseline is not advisory.** The [Testing Target's baseline](../targets/app/testing.md#baseline) holds wherever its conditions hold: its tests are written with what they prove.

## Transition from Prototype

When switching from Prototype to Guided, first assess the existing work against the new Goal and the applicable Targets. Record the selected Strategy and the assessment in Current Work; switching Strategy does not approve earlier outputs or verify prototype behavior.

- Select and record the Targets in scope in `specs/architecture/`, resolving architecture and stack choices needed for the Goal: a prototype on `mde-runtime` selects its full stack here. Then review the Goal: its `strategy`, its *Strategy* section, and its Targets (`work/targets.json`), now those this Strategy keeps ([Goal](../metamodel/work/goal.md#keeping-the-goal-in-step)).
- Compare existing Specs and App with those Targets' Outputs and the current Meta-model. For each applicable output, distinguish present and sufficient, present but incomplete or legacy-shaped, missing, and inapplicable with a reason. Include required concepts, their structure and relationships, unresolved decisions, and implementation gaps; do not create every Meta-model type regardless of relevance.
- Carry forward the agreed requirements, data profiles, recorded page set, and generated pages. Fill missing detail supported by existing decisions in its owning Specs; put business policy that needs the user in Questions. Retain known implementation and verification gaps as Findings, and record the remaining work and recommended stages in Status.
- Assess the two things a runtime prototype stands in for and the build does not keep. **Data:** the frontend's data-access module calls the runtime; the Frontend stage replaces it with one calling the application's own backend (`API_BASE`) and sets `SERVER_SOURCE=api`, the pages unchanged ([configured data sources](../features/prototyping/data-source-switch.md)); a page that calls the runtime itself is a gap. **Identity:** a prototype before users trusts the role and person each request names (`x-role`, `x-actor`); one with users (`AUTH_MODE=local`, the entities that are people applying [User Account](../optional-features/security/user-account.md)) logs them in with `@ai-mde/auth`. The build resolves the principal at the server's request boundary ([identity context](../architecture/domain-and-access.md#identity-context)) and enforces Authorization there: on a Node stack with the same package (its NestJS adapter, or `NodeAuthRoutes`), so the users, the login page and the sessions carry over; never from a named role. The role switcher stays a development affordance, never the source of identity. Neither works in the build because it worked in the prototype.
- Use this assessment to choose the stages still needed. Do not skip Requirements or Design solely because a prototype runs. Existing approvals remain scoped to what the user saw; new consequential choices and stage progression follow the selected Strategy's controls.

The assessment is not a full verification run: the whole is verified as the stages it needs complete ([Verify and audit](#verify-and-audit)). When resuming after the switch, use the recorded assessment and update it for changed scope rather than repeating it from scratch.

## Stages

The stages run in this order by default. From the Goal and this Strategy, the AI takes the stages the Goal needs, skips the rest, and says which; a Goal to fix a page may start at Frontend. A stage may revisit an earlier one when it finds a gap there.

| Stage | Covers | Targets |
|---|---|---|
| [Requirements](stages/requirements.md) | What the application means, needs, and allows | requirements |
| [Architecture](stages/architecture.md) | Goal, architecture, and technology stack; the Targets in scope | architecture |
| [Design](stages/design.md) | How the requirements are realized | application design, API design, UI design, persistence design |
| [App skeleton and tooling](stages/skeleton.md) | The runnable shell: layout, scripts, configuration, database | dev setup, run app |
| [Backend](stages/build-backend.md) | Server, API, persistence, integrations | API, persistence, server, integration |
| [Frontend](stages/build-frontend.md) | User interface | web UI |
| [Testing](stages/testing.md) | Proving the behavior | testing, evidence |
| [Docs](stages/docs.md) | User guides | documentation |

[Release](stages/release.md) follows the sequence when the user asks for one.

A stage names an outcome, not a kind of code: a stage the runtime or the stack already provides produces only what it still needs (see the [Prototype Strategy](prototype.md#stages-in-a-prototype)).

The stack lists candidate Targets; this Strategy selects those that apply, recorded as the Targets in scope (see [Architecture](stages/architecture.md)).

## How a stage runs

1. **Read** the Goal, Current Work, the Specs, and the App as they are.
2. **Plan**: decide what the stage produces (Specs, App, or both) and the activity, from the Goal and this Strategy. Take the Targets in scope whose *Applies when* matches what the stage produces; a stage that adds an endpoint and its table takes API and persistence.
3. **Produce** the output, guided by those Targets and shaped by the [Meta-model](../metamodel/README.md); follow the stage's control. Work in whole pieces: a piece is the stage's output, or, in Backend and Frontend, one capability's. Read what the piece needs once, whole and together (its design, its Targets, the code it changes: several files in one step, not a search and a fragment at a time); plan it; then write its files together, each whole, from the design, in as few steps as the tool allows (several files in one step when it can), rather than one file or fragment per step. Every step re-reads the context it adds to, so a piece written in ten steps costs far more than one written in two. When the application's existing code disagrees with the Method or its Targets, the code is what is wrong: change it to the Method, never the other way. Ask a question when the work depends on something only the user knows (see [Questions](#questions)).
4. **Verify the piece once it is written: produce, verify, fix.** When a piece is written, verify its Targets yourself, never asking the user to: `mde verify --current` (quick: a Target whose output is Specs skips the build and the tests, and the Evidence Package is left as it is). Not after each file or edit: each run builds and tests, and what it prints stays in the context of every step after it. Read what the run prints, once; do not search the Evidence or run it again to read it. Fix **everything** the run reports as failed or short, then verify once more: never one item per run. Each failure gets one fix: when it remains after that fix (the run marks it *same as the last run*), stop working on it, record it as a [Finding](#findings), and leave the decision to the user. Never weaken a Check, a test, or a Target to get a pass, and never meet one with its shape alone. Set `started` on the Target's record in [`work/targets.json`](../metamodel/work/targets.md) as its work begins (the scope: `*`, a capability, or one requirement); only when the Target passes, and that work is done, set `completed`: from then on it is graded.
5. **Record** the work in Current Work, and keep what was created traceable to the Specs it realizes, as the Targets' traceability rules say.
6. **Verify the whole, and audit**, as the stage completes ([Verify and audit](#verify-and-audit)): `mde verify` over every Target, once, and once more after its fixes (not during the stage: the pieces were verified as they were written), which writes the [Evidence](../metamodel/evidence/README.md) and each completed Target's `verified`, and, for the Targets later stages build on, a second agent's audit against their Audit ([`mde audit`](../commands/audit.md)), which writes their `audited`.
7. **Report** in [Status](../metamodel/work/status.md): passed, failed, or blocked on a question, with the recommended next step.

   Carry the stage through: go on from one capability or Target to the next until the stage's Targets are completed, or a [Question](#questions) or a Finding blocks them. Do not stop to report after each piece; a passing suite that covers none of the stage's work is not progress.
8. **Commit** coherent work with its Specs references. A commit may contain work awaiting verification or a known gap; say so rather than calling it passed.

Moving to the next stage is the user's decision, and it is the approval of the stage before: the user says so, or uses [`mde proceed`](../commands/proceed.md) (or [`mde go`](../commands/go.md), which approves each stage that passes, to the Goal), and Status records it under **Approved**. Never move on by inferring a go from silence or from the ability to continue.

A stage's control applies when the work it guards is attempted. If its condition is not met, do not silently bypass it: say what is missing and help the user resolve it. The user may waive a control explicitly; record the waiver with the current work.

Fix a failure in the concept or code that owns it; never hide it with compensating metadata.

## Verify and audit

The agent verifies each piece of work once it is written ([How a stage runs](#how-a-stage-runs), step 4): once, and once after its fixes, not after each file. The whole is verified, and the work audited by a second agent, at these points, and whenever the user asks (`mde verify`, `mde audit` with a scope):

| When | What | Why |
|---|---|---|
| Each stage, as it completes | `mde verify`, the whole, run by the agent once; what it reports is fixed, and it runs once more | the Evidence shows what each approved stage proved |
| As its stage completes, for the Targets later stages build on: the business requirements, the architecture, the application, API, UI and persistence designs, and the API, server, persistence and integration | `mde audit` of those Targets | a Finding in them found later is fixed again in everything built on it |
| When the Goal is claimed, for the rest: the dev setup and run app, the web UI, testing, evidence, documentation, and deployment | `mde audit` of those Targets, once | nothing builds on them: a late Finding is a local fix |
| After an audit's Findings are fixed | a focused re-audit of those Findings only (`mde audit F-019 F-020`) | the rest of the Target was judged already; a whole re-audit only finds new things to judge |
| Before a release | `mde verify`, and the audit of every Target in scope whose audit is older than its last change | every applicable Check passed or waived, the audit clean, blocking Findings fixed or accepted ([Release](stages/release.md)) |

A stage is complete when its Targets pass and, for a stage whose Targets later stages build on, its audit finds nothing fake, or the user waives what remains. On a failure left after its one fix, the stage stops, recorded as a Finding, until the user decides. Known gaps stay visible either way.

## Questions

[Questions](../metamodel/work/questions.md) (`work/current/questions.md`) hold what the work needs from the user:

- Add a question when work depends on information the user has not given. Never invent the missing business policy: ask, and state the default assumed meanwhile, then continue on it.
- Keep open questions visible; never resolve or delete them silently.
- When the user answers, or asks to proceed ([Proceed](../commands/proceed.md)), put the resulting knowledge in the owning Spec, then move the entry under `## Resolved` with the outcome. Carry unresolved questions forward when the current work is archived.

## Findings

[Findings](../metamodel/work/finding.md) (`work/current/findings.md`) hold what verification, audit, or the user's review found:

- Record failures, gaps, or violations found during verification, audit, or review; keep known unresolved gaps visible during work.
- A finding stays open until it is fixed and verified, or the user accepts it. Only the user accepts a blocking finding, and the acceptance says why.
- A release needs every applicable Check passed or waived, as a current [Evidence Package](../metamodel/evidence/evidence-package.md) shows, and every blocking finding fixed or explicitly accepted. Completed current work moves to `work/history/` with its findings.

## Review

A review is the user's feedback and corrections to the Specs, given at any time in the Workbench; it is not a step of the flow and does not hold it up. A [Review](../metamodel/work/review.md) marks pages between two commits as needing change or clarification, with a note; an [Annotation](../metamodel/work/annotation.md) attaches a request to a document or a page element. The agent never writes them. It reads the open ones, makes the requested changes, answers clarifications in the Specs or `questions.md`, records what it could not resolve as Findings, and marks annotations done with where the change went.

A formal review that the work waits for happens only when the user asks for one, for example at a checkpoint they set; waiting for it is the user's decision.

## Work and Specs

Current Work records what was done and why; [its Location](../metamodel/work/current-work.md#location) lists everything `work/` may hold, and nothing else goes there. Specs hold durable application knowledge: work may create or change them.

## User authority

The user controls the project and may correct the flow at any time: redirect a stage, waive a control, or set another Goal (a prototype, or a build). Never infer a waiver from silence, urgency, or the ability to continue technically; make the missing control visible and get explicit direction.

When the Goal looks achieved, say so with what shows it; the user decides, and sets the next Goal.
