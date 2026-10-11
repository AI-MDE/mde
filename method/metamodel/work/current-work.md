---
type: concept-type
title: Current Work
description: The bounded work currently being performed toward a Goal.
icon: 🔨
---

# Current Work

Current Work is the bounded work the user is doing now: what is being worked on, the active Strategy, and the expected output when useful. MDE does not require Phase, Work Package, or similar organizational labels; Scope is recorded only when the work is a slice of the application (below). Current Work records what was done and why; durable application knowledge belongs in Specs.

## Location

The `work/` area. These are the only things in it, whatever the Strategy:

| Path | What | Written by |
|---|---|---|
| `work/goal.md` | the [Goal](goal.md) | the user and the agent |
| `work/current/README.md` | this concept (`type: current-work`): what is being worked on, the active Strategy | the agent |
| `work/current/status.md` | [Status](status.md) | the agent |
| `work/current/scope.json` | what the work deliberately defers within the Goal's scope, until when, and why, and the user's waivers (below) | the agent, agreed with the user |
| `work/current/questions.md` | [Questions](questions.md) | the agent, answered by the user |
| `work/current/findings.md` | [Findings](finding.md) | the agent |
| `work/current/release-notes.md` | [Release Notes](release-notes.md), while a release is prepared | the agent |
| `work/current/method-update/` | the latest `mde update-app` report, with MDE's versions of files to merge | `mde update-app` |
| `work/reviews/<id>.json` | [Reviews](review.md) | the user, in the Workbench |
| `work/notes/annotations.jsonl`, `work/notes/page-annotations.jsonl` | [Annotations](annotation.md) | the user, in the Workbench |
| `work/history/<work>/` | completed current work worth keeping (the files above, moved as they were) | the agent, when the work completes |

Nothing else goes in `work/`:

- **Scripts**: a one-off script the agent writes to make a change is temporary; delete it once it has run (or use a temporary folder outside the project). A script worth keeping is part of the application, in the App area, declared as a project operation.
- **Test output and logs**: they are evidence, written to `evidence/` by `mde verify` and the test suites; anything else is not kept.
- **The agent's own analysis** (an impact assessment, a recheck, a reconciliation): its conclusions go in `findings.md` and `status.md`, briefly; never as separate reports.
- **Durable knowledge**: a decision goes where it applies (the architecture, an Entity Design, the catalog, the page set), requirements in the requirements Specs; never in a notes file.
- **Copies** of Specs, Method files, or earlier versions: Git keeps history.

## Scope, when the work is sliced

The Goal states the scope (the whole application, or a slice of its capabilities: [Goal](goal.md#structure)). Within it, `work/current/scope.json` says what the work deliberately leaves for later, so the evidence can tell what is deferred on purpose from what was missed:

```json
{ "deferred": [ { "items": ["pages"], "until": "the pages on the real API", "reason": "the API first, proven by scenarios" } ] }
```

(An older `"slice"` here, naming the slice in prose, is read as a note; the scope itself is the Goal's.)

An item is `pages` (every page), `page:<name>`, `capability:<name>`, `use-case:<name>`, `operation:<Entity>.<operation>`, `rule:<slug>`, or `term:<id>`. A requirement not built and not deferred is missed: [Coverage](../evidence/coverage.md) reports it, and it is a [Finding](finding.md). Without the file, everything in the Goal's scope is due. When the slice completes, the next one replaces it; Git keeps the history.

The same file records the user's **waivers** ([Strategy](strategy.md#waivers)): a box of the Evidence (its item id) or a single Check (its id, as `targets/verification/<target>.md` shows it) that the user accepts as not passing, and why. The agent writes a waiver only when the user gives it explicitly:

```json
{ "waived": [ { "item": "frontend-exercised", "reason": "the admin pages are generated and untested on purpose", "by": "user", "date": "2026-10-08" },
              { "check": "end-to-end-tests/use-cases-walked", "reason": "no use case has a screen yet", "by": "user", "date": "2026-10-08" } ] }
```

A deferral says *not yet*; a waiver says *accepted as it is*. Both are visible in the Evidence, and neither is ever counted as passed.

## Structure

`work/current/README.md`, its front matter naming the stage the work has reached:

```markdown
---
type: current-work
stage: backend
---
```

`stage` is one of the Strategy's stages (`requirements`, `architecture`, `design`, `skeleton`, `backend`, `frontend`, `testing`, `docs`, `release`): the Targets of that stage and the ones before it are due; later ones are not yet. The agent updates it when the user moves the work to the next stage. Without it, every Target the Strategy keeps is due.

- What is being worked on, and the expected output
- Strategy: a link to the Method's Strategy file (`strategy/prototype.md`, `guided.md`, or `controlled.md`), the same one the Goal names
- Links to the status, questions, findings, and any open reviews
