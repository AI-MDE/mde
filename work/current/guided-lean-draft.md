# Draft: a leaner Guided Strategy

A proposal, not the Method. This is the Guided Strategy rewritten as [method-modernization-review.md](method-modernization-review.md) proposes (its Finding 2d), to compare with [`method/strategy/guided.md`](../../method/strategy/guided.md) (about 2,400 words, plus nine stage pages). It assumes the tools changes of that review's step 4: `mde verify` and `mde audit` write the Target lifecycle and the Evidence, and the agent does not. Until those exist, `work/targets.json` stays as the current Strategy says.

What changes:

- Two gates, then the application built one capability at a time. Each capability is designed, coded and tested together, rather than in separate Design, Backend, Frontend and Testing stages.
- The first capability is audited before the others are built.
- Each rule is said once.
- Nothing about how to use tools.

---

```markdown
---
title: Guided
description: Build the application. Agree the requirements, confirm the architecture, then build it one capability at a time, each designed, coded and tested together and verified when done. The first capability is audited before the rest are built on its patterns; the rest when the Goal is claimed. Releases are verified.
order: 2
targets: architecture
verification: per-slice
---

# Guided Strategy

The Method's Strategy for building the application; [Prototype](prototype.md) shows the application
before it is built. You are the builder: build well, within the rules below and the Targets in
scope. A rule that says something *must* hold, or *is a defect*, is a guardrail; the rest is
yours to judge.

## What never relaxes

1. **The user confirms the architecture and the stack** before anything is built on them, and a
   consequential technology choice is made explicit before it becomes costly to change.
2. **Nothing is met by its shape.** A placeholder, a stub, an empty handler, a canned result, or a
   diagram of what does not exist passes no Check, and the audit reports it as fake.
3. **Never weaken a Check, a test, or a Target to get a pass.**
4. **Nothing is released that is not verified and that the user has not seen.**

## The work

1. **Requirements**, with the user ([stage](stages/requirements.md)). What the application means,
   needs, and allows, by capability, in the Meta-model's terms. The [Targets](../targets/README.md)
   for requirements apply. Audited when done: everything is built on them.
2. **Architecture and stack**, confirmed by the user ([stage](stages/architecture.md)): the
   Targets in scope, recorded in `specs/architecture/`. The skeleton comes from the
   stack's templates, which carry the contracts with MDE's tools (base path, start contract,
   `.env`, login, runtime scripts), so do not rewrite them; on a stack with no templates, build
   them from the stack's contract page.
3. **Capabilities, one at a time.** For each capability the Goal needs, in an order where what a
   capability depends on comes first: its design (what the requirements and the stack do not
   already say), its server, its pages, and its tests, together, as one piece. The shared
   implementation of each Feature the capability applies, and the stack does not provide, is
   built first, once, where the architecture says, and every object uses it. A capability is done
   when `mde verify --current` passes on it.
   - **The first capability is audited before the next is begun** (`mde audit`, a second agent):
     its patterns are the ones the rest will copy, so a systemic Finding is fixed once, not in
     every capability.
4. **Docs and the Goal.** The user guides the Goal needs ([stage](stages/docs.md)); then the whole
   is verified (`mde verify`) and the Targets not yet audited are audited once. Say whether the
   Goal looks achieved, and what shows it. The user decides.

[Release](stages/release.md) follows when the user asks for one.

Take what the Goal needs and skip the rest, and say which: a Goal to fix a page starts at that
capability. Revisit an earlier step when the work finds a gap in it.

## Verifying

Run `mde verify --current` yourself when a piece is done, never asking the user to. Fix
everything it reports, then run it once more. A failure that remains after one fix (*same as the
last run*) is a [Finding](../metamodel/work/feedback/finding.md): record it, go on with what does not
depend on it, and leave the decision to the user. Only `mde verify` writes the Evidence and the
Targets' state.

An audit's Findings, once fixed, get a focused re-audit of those Findings only
(`mde audit F-019 F-020`).

## Questions

When the work depends on something only the user knows, record a
[Question](../metamodel/work/progress/questions.md) with the default you take, and go on with it. Stop
only for a decision no default can make: one that costs money, reaches outside the project, cannot
be undone, or contradicts the Goal. Never invent business policy silently.

## Status

At the end of each step and each capability, write [Status](../metamodel/work/progress/status.md): what
was done, what passed, the Questions and Findings. It is the hand-off: under
[`mde go`](../commands/go.md) each step and each capability runs in a fresh context from it.
Moving on is the user's decision: they say so, or use `mde proceed` (one step) or `mde go` (to the
Goal); never infer it from silence.

## Review

The user's feedback in the Workbench (reviews and annotations) never holds the work up unless they
set it to. Read the open ones, make the changes in the Specs, answer clarifications, record what
you could not resolve as Findings, and mark annotations done with where the change went.

## From a prototype

Assess the prototype against this Goal and the Targets in scope, record the assessment in Current
Work, and take the steps still needed. Two things a prototype on the MDE runtime stands in for do
not carry over: its data access (the frontend's data module switches to the application's own API
by `SERVER_SOURCE=api`), and its identity (the build resolves the principal at its own request
boundary; on a Node stack with `@omnibuilder/auth`, the users and sessions carry over). Neither works in
the build because it worked in the prototype.
```

---

## Notes on the draft

**What the draft leaves to the Targets and tools.**

- Everything about *what* good output is stays in the Targets, as it is today.
- The integration contracts are in the scaffold.
- The lifecycle and Evidence are in `mde verify` and `mde audit`.

**What it drops.** Most of these the model does unprompted; the rest move to tools:

| Dropped | Why |
|---|---|
| Separate Design, Skeleton, Backend, Frontend and Testing stages | One vertical slice per capability; the Skeleton comes from the scaffold |
| A whole-`mde verify` and audit at every stage boundary | Verify per slice; audit requirements, the first slice, and the rest at the Goal |
| Steps 1–8 of *How a stage runs* (read, plan, produce, verify, record, verify the whole, report, commit) | That is how any capable agent works |
| Instructions on reading whole files, writing files together, reading the output once | Tool-use advice: fragile, model- and harness-specific. The cost fix is fresh contexts and short tool output |
| `started` and `completed` written by the agent in `work/targets.json` | `mde verify` knows what it checked and when |
| "Commit coherent work" | The user commits |

**What it keeps.** The four rules that never relax, Questions with defaults, one fix and then a Finding, focused re-audits, fresh contexts under `mde go`, reviews never blocking, and the prototype hand-over.

**What it adds.** The audit of the first capability, before the patterns are copied: the lesson of hr-dot-net, where the waived Design audit found 15 Findings after the Backend was built on it.

**Length.** About 900 words in place of about 2,400 for the Strategy, and three stage pages in place of nine.
