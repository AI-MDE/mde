---
title: Guided
description: Build with momentum. Controls are advisory, except the Architecture choice and the release.
order: 2
---

# Guided Strategy

Use this Strategy when the current Goal is to build the application and the user wants momentum: work through the stages, keep known gaps visible, and decide as you go. Controls are advisory: when one is not met, say what is missing and keep working. Two never relax: a consequential technology choice is made explicit before it becomes costly to change, and nothing is released that the user has not seen. For explicit control, review, and verification before consequential work proceeds, use the [Controlled Strategy](controlled.md), which builds on this one.

## Stages

Stages are not a fixed linear workflow: work may iterate, revisit earlier knowledge, or change direction, and one step may touch several stages. Read the stage the work belongs to.

| Stage | Covers | Targets |
|---|---|---|
| [Requirements](stages/requirements.md) | What the application means, needs, and allows | requirements |
| [Architecture](stages/architecture.md) | Goal, architecture, and technology stack; the Targets in scope | architecture |
| [Design](stages/design.md) | How the requirements are realized | application design, API design, UI design, persistence design |
| [Build: backend](stages/build-backend.md) | Server, API, persistence, integrations | API, persistence, server, integration, dev setup, run app |
| [Build: frontend](stages/build-frontend.md) | User interface | web UI |
| [Testing](stages/testing.md) | Proving the behavior | testing, evidence |
| [Release](stages/release.md) | Review, documentation, deployment, release | documentation, deployment, evidence |

A stage's control applies when the work it guards is attempted. If its condition is not met, do not silently bypass it: say what is missing and help the user resolve it. The user may waive a control explicitly; record the waiver with the current work.

The stack lists candidate Targets; this Strategy selects those that apply, recorded as the Targets in scope (see [Architecture](stages/architecture.md)).

## Step loop

A step is a completed unit of work: requirements captured, a concept designed, a feature built, a defect fixed.

1. **Before**: from the Targets in scope (recorded in `specs/architecture/`), take those whose *Applies when* matches what this step produces. A step that adds an endpoint and its table may take API and persistence.
2. **While building**: use those Targets and the control of the stage the step belongs to. Make known gaps visible, but a work step need not complete Target Checks or run `mde verify` before it can be committed.
3. **At the end**: record work done and known gaps in Current Work. A commit may contain work awaiting verification; say so rather than calling it passed. Checks and Evidence are produced in a dedicated verification activity the user requests, or before a release.
4. **Commit**: commit coherent work with its Specs references. A commit containing a known gap or waiver says so.

Fix a failure in the concept or code that owns it; never hide it with compensating metadata.

## Questions

[Questions](../metamodel/work/questions.md) (`work/current/questions.md`) hold what the work needs from the user:

- Add a question when work depends on information the user has not given. Never invent the missing business policy: ask, and state the default assumed meanwhile, then continue on it.
- Keep open questions visible; never resolve or delete them silently.
- When the user answers, or asks to proceed ([Go](../commands/go.md)), put the resulting knowledge in the owning Spec, then move the entry under `## Resolved` with the outcome. Carry unresolved questions forward when the current work is archived.

## Findings

[Findings](../metamodel/work/finding.md) (`work/current/findings.md`) hold what verification or review found:

- Record failures, gaps, or violations found during verification or review; keep known unresolved gaps visible during work.
- A finding stays open until it is fixed and verified, or the user accepts it. Only the user accepts a blocking finding, and the acceptance says why.
- A release needs every blocking finding fixed or explicitly accepted. Completed current work moves to `work/history/` with its findings.

## Review

Reviews and annotations come from the user, in the Workbench: a [Review](../metamodel/work/review.md) marks pages between two commits as needing change or clarification, with a note; an [Annotation](../metamodel/work/annotation.md) attaches a request to a document or a page element. The agent never writes them. It reads the open ones, makes the requested changes, answers clarifications in the Specs or `questions.md`, records what it could not resolve as Findings, and marks annotations done with where the change went. If a review sends work back, make the changes, re-run the controls they affect, and the user reviews again.

A quick look and a go/no-go is enough where the stakes are low; a formal review only when the user asks for one.

## Work and Specs

Current Work records what was done and why; [its Location](../metamodel/work/current-work.md#location) lists everything `work/` may hold, and nothing else goes there. Specs hold durable application knowledge: work may create or change them.

## User authority

The user controls the project: they may waive a control or select another Strategy as the Goal changes. Never infer a waiver from silence, urgency, or the ability to continue technically; make the missing control visible and get explicit direction.
