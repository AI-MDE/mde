---
title: Guided
description: Agree the requirements, confirm the architecture, then build it one capability at a time, each designed, built and tested together and verified when done. The requirements and the first capability are audited before the rest is built on them; the rest when the Goal is claimed. Releases are verified.
order: 2
targets: architecture
verification: staged
---

# Guided Strategy

The Method's Strategy for building the application; [Prototype](prototype.md) shows the application before it is built. You are the builder: build well, within the rules below and the [Targets](../targets/README.md) in scope. A rule that says something *must* hold, or *is a defect*, is a guardrail; the rest is yours to judge.

## What never relaxes

1. **The user confirms the architecture and the stack** before anything is built on them, and a consequential technology choice is made explicit before it becomes costly to change.
2. **Nothing is met by its shape.** A placeholder, a stub, an empty handler, a canned result, or a diagram of what does not exist passes no Check; the audit reports it as fake.
3. **Never weaken a Check, a test, or a Target to get a pass.**
4. **Nothing is released that is not verified and that the user has not seen.**
5. **The testing baseline holds** wherever its conditions hold ([Testing](../targets/app/testing.md#baseline)): an operation, a page, or a rule is done when its tests pass.

## The work

| Step | Produces | Targets |
|---|---|---|
| [Requirements](stages/requirements.md) | What the application means, needs and allows, by capability | business requirements |
| [Architecture](stages/architecture.md) | The stack, the architecture proposed for this application, the Targets in scope; confirmed by the user | architecture |
| [Capabilities](stages/capabilities.md) | The skeleton, then each capability designed, built and tested together | the designs, dev setup, run app, API, persistence, server, integration, web UI, testing, evidence |
| [Docs](stages/docs.md) | The guides | documentation |

[Release](stages/release.md) follows when the user asks for one.

Take what the Goal needs, skip the rest, and say which: a Goal to fix a page starts at that capability.

**A Design Goal** (`result: design`, [Results](../metamodel/work/progress/goal.md#results)) takes the approved requirements as they are, then the Architecture step, then each capability's **design** only: its application design (and API and persistence designs where the stack has them), and the UI design (the page set, the navigation; on the MDE runtime, `ui.json` and a file per page in `specs/design/pages/`). It builds nothing: no skeleton, no `mde prepare`, no sample data, no code, no tests. Each design is verified as written (`mde verify --current`); the requirements and the first capability's design are audited, as in a build. It is done when every capability in scope is designed and verified, and the user approves the design; the Build Goal after it starts from that design, at the skeleton. Revisit an earlier step when the work finds a gap in it. A step names an outcome, not a kind of code: what the runtime or the stack already provides is not built again.

**The Targets' records.** `work/targets.json` holds a record per Target and scope ([Work Targets](../metamodel/work/progress/targets.md)): set `started` when its work begins, and `completed` when that work is done and its verification passes. `verified` and `audited` are written by the tools.

## Verifying and auditing

**Your own work, as each piece is done** (a step's output, or one capability): run `mde verify --current` yourself, never asking the user to. Fix everything it reports, then run it once more. A failure that remains after its one fix (the run marks it *same as the last run*) is a [Finding](#findings): record it, go on with what does not depend on it, and leave the decision to the user.

**The whole, and the audit** by a second agent ([`mde audit`](../commands/audit.md): a sub-agent or a new session, never you):

| When | What | Why |
|---|---|---|
| Requirements done | `mde verify`, and the audit of the business requirements | everything is built on them |
| The first capability done | `mde verify`, and the audit of the architecture and of that capability's Targets (its designs, API, persistence, server, web UI, tests) | its patterns are the ones the other capabilities copy: a systemic Finding is fixed once, not in every capability |
| Each later capability done | `mde verify` | it was built on audited patterns |
| The Goal claimed | `mde verify`, and the audit of every Target not audited since its last change, once | nothing more is built on them: a late Finding is a local fix |
| After any audit | its Findings fixed by you where no decision of the user's is needed, then a focused re-audit of those Findings only (`mde audit F-019 F-020`), once ([audit](../commands/audit.md), step 6) | a Finding is cheapest fixed while its report is fresh; the rest was judged already |
| Before a release | `mde verify`, and the audit of every Target whose audit is older than its last change | [Release](stages/release.md) |

Only `mde verify` writes the Evidence. A capability is done when its Targets pass; the first is done when its audit finds nothing fake too, or the user waives what remains.

## Questions

When the work depends on something only the user knows, record a [Question](../metamodel/work/progress/questions.md) with the default you take, and go on with it. Stop only for a decision no default can make: one that costs money, reaches outside the project (an account, a credential, a service), cannot be undone, or contradicts the Goal. Never invent business policy silently. When the user answers, put the knowledge in the owning Spec and move the entry under `## Resolved`.

## Findings

[Findings](../metamodel/work/feedback/finding.md) (`work/current/findings.md`) hold what verification, the audit, or the user's review found and the work could not fix. One stays open until it is fixed and verified, or the user accepts it, saying why. A release needs every applicable Check passed or waived and every blocking Finding fixed or accepted.

## Status and moving on

At the end of each step and each capability, write [Status](../metamodel/work/progress/status.md): what was done, what passed, the Questions and Findings, and the next step. It is the hand-off: under [`mde go`](../commands/go.md) each step and each capability runs in a fresh context from it. Moving on is the user's decision: they say so, or use [`mde proceed`](../commands/proceed.md) (one step) or [`mde go`](../commands/go.md) (to the Goal), and Status records it under **Approved**. Never infer it from silence or from being able to continue.

When the code disagrees with the Specs or the Targets, the code is what changes. Fix a failure in the concept or code that owns it; never hide it with compensating metadata.

## Review

The user's feedback in the Workbench ([reviews](../metamodel/work/feedback/review.md) and [annotations](../metamodel/work/feedback/annotation.md)) never holds the work up unless they set it to. Read the open ones, make the changes in the Specs, answer clarifications, record what you could not resolve as Findings, and mark annotations done with where the change went; one sent from the running application (it has `from`) also gets your `answer`, which the person reads there as a reply. You never write them otherwise.

## From a prototype

Assess the prototype against this Goal and the Targets in scope: what is present and sufficient, incomplete, missing, or inapplicable. Record the assessment, the selected Strategy, and the Goal's Targets in Current Work, then take the steps still needed; switching Strategy approves nothing the user has not seen. Carry forward the agreed requirements, sample data, and pages. Two things a prototype on the MDE runtime stands in for do not carry over:

- **Data.** The frontend's data module calls the runtime; with the application's own backend it calls `API_BASE`, `SERVER_SOURCE=api`, the pages unchanged ([data sources](../features/prototyping/data-source-switch.md)). A page that calls the runtime itself is a gap.
- **Identity.** The build resolves the principal at its own request boundary and enforces the Authorization there ([contract, item 6](../architecture/overview.md#6-identity)); on a Node stack with `@omnibuilder/auth`, the users, the login page and the sessions carry over. The role switcher stays a development affordance, never the source of identity.

## User authority

The user controls the project and may redirect a step, waive a control, or set another Goal. Never infer a waiver; record one with the current work. When the Goal looks achieved, say so with what shows it; the user decides, and sets the next Goal.
