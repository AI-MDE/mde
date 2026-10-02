---
type: concept-type
title: Current Work
description: The bounded work currently being performed toward a Goal.
icon: 🔨
---

# Current Work

Current Work is the bounded work the user is doing now: what is being worked on, the active Strategy, and the expected output when useful. MDE does not require Phase, Work Package, Scope, or similar organizational labels. How the agent keeps it is in the [Strategy](../../strategy/README.md#work-and-durable-knowledge).

## Location

The `work/` area. These are the only things in it; anything else does not belong in Work.

| Path | What | Written by |
|---|---|---|
| `work/goal.md` | the [Goal](goal.md) | the user and the agent |
| `work/current/README.md` | this concept (`type: current-work`): what is being worked on, the active Strategy and its rigor | the agent |
| `work/current/status.md` | [Status](status.md) | the agent |
| `work/current/questions.md` | [Questions](questions.md) | the agent, answered by the user |
| `work/current/findings.md` | [Findings](finding.md) | the agent |
| `work/current/release-notes.md` | [Release Notes](release-notes.md), while a release is prepared | the agent |
| `work/current/method-update/` | the latest `mde update-app` report, with MDE's versions of files to merge | `mde update-app` |
| `work/reviews/<id>.json` | [Reviews](review.md) | the user, in the Workbench |
| `work/notes/annotations.jsonl`, `work/notes/page-annotations.jsonl` | [Annotations](annotation.md) | the user, in the Workbench |
| `work/history/<work>/` | completed current work worth keeping (the files above, moved as they were) | the agent, when the work completes |

## Structure

`work/current/README.md`:

- What is being worked on, and the expected output
- Strategy (a link to the Method's Strategy) and its rigor
- Links to the status, questions, findings, and any open reviews
