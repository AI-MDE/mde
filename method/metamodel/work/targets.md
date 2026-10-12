---
type: concept-type
title: Work Targets
description: The Goal's Targets, its scope and slices, and how far each Target has come, as dates.
icon: 🎯
---

# Work Targets

`work/targets.json` is the one place the tools read what the work is held to and how far it has come: the [Goal](goal.md)'s Targets, its scope, the slices it is built in, and for each Target in the current slice when it was completed, verified, and audited. The Goal itself (`work/goal.md`) says the same for people, in words.

## Structure

```json
{
  "targets": ["business-requirements", "architecture", "application-design", "api-design", "ui-design",
              "persistence-design", "api", "persistence", "server", "web-ui", "testing", "evidence",
              "documentation", "dev-setup", "run-app"],
  "leftOut": { "deployment": "no deployment in this Goal (agreed 2026-10-08)" },
  "scope": "whole",
  "slices": [
    {
      "id": "client-workspace",
      "scope": { "capabilities": ["client-management"], "useCases": ["onboard-client"] },
      "stage": "frontend",
      "deferred": [{ "items": ["page:client-report"], "until": "slice 2", "reason": "the workspace first" }],
      "targets": {
        "business-requirements": { "completedAt": "2026-10-08T15:02:00Z", "verifiedAt": "2026-10-08T15:40:00Z", "auditedAt": "2026-10-08T16:10:00Z" },
        "architecture": { "completedAt": "2026-10-09T11:00:00Z", "verifiedAt": "2026-10-09T11:20:00Z" },
        "api": { "completedAt": "2026-10-10T18:30:00Z" }
      }
    }
  ],
  "waived": [{ "check": "end-to-end-tests/use-cases-walked", "reason": "no use case has a screen yet", "by": "user", "date": "2026-10-08" }]
}
```

- `targets`: the Targets the Goal is held to, by id, or `"pending"` while the architecture is not chosen yet: what the Strategy's logic keeps from the architecture's, as agreed with the user ([Strategy](strategy.md#which-targets-how-rigorously)). Without them, tools derive the Targets from the Strategy and the architecture, and the Evidence page says the Goal does not record them.
- `leftOut`: the architecture's Targets this Goal deliberately does not take, each with its reason. They stay on the [Evidence Package](../evidence/evidence-package.md), named *left out by the Goal*. A Target the Strategy and architecture give that is neither in `targets` nor in `leftOut` makes the Goal out of step.
- `scope`: `"whole"` (the whole application), or the capabilities the Goal covers (`{ "capabilities": [...] }`, by their folder names). Everything outside it is out of this Goal's scope: not built, not counted, and shown as such, never as missed.
- `slices`: the vertical slices the Goal is built in, in order; **the last is the current one**. A Goal built all at once has one slice.
  - `id`: a short name.
  - `scope`: what the slice covers within the Goal's scope: `capabilities` (folder names) and `useCases` (use-case file names, without `.md`); `null` for the whole of the Goal's scope. A requirement outside it is deferred to a later slice, not missed.
  - `stage`: the stage the slice has reached (`requirements`, `architecture`, `design`, `skeleton`, `backend`, `frontend`, `testing`, `docs`, `release`): a Target whose stage comes later is not yet due.
  - `deferred`: what the slice deliberately leaves for later, so the evidence can tell what is deferred on purpose from what was missed. An item is `pages` (every page), `page:<name>`, `capability:<name>`, `use-case:<name>`, `operation:<Entity>.<operation>`, `rule:<slug>`, or `feature:<id>`. A requirement in scope, not built and not deferred, is missed: [Coverage](../evidence/coverage.md) reports it, and it is a [Finding](finding.md).
  - `targets`: for each Target, its dates in this slice (ISO 8601), each written by whoever earns it:

    | Date | Written by | When |
    |---|---|---|
    | `completedAt` | the agent | its work in the slice is done and `mde verify --target <id>` passes for it: every Check it can meet is met, and nothing in the slice's scope is left for it |
    | `verifiedAt` | `mde verify` | after it was completed, a run in which all its evidence passed (or was waived); a failing run leaves the last date |
    | `auditedAt` | the auditing agent ([`mde audit`](../../commands/audit.md)) | a second agent has judged it and written its Audit Report |

- `waived`: the user's [waivers](strategy.md#waivers): a box of the Evidence (`item`, its id) or a single Check (`check`, its id, as `targets/verification/<target>.md` shows it) accepted as not passing, with the reason, `by: "user"`, and the date. The agent writes one only when the user gives it explicitly.

A deferral says *not yet*; a waiver says *accepted as it is*. Both are visible in the Evidence, and neither is ever counted as passed.

## What the dates decide

Within the current slice, each Target the Goal keeps is:

| State | When | Verify | Audit |
|---|---|---|---|
| **Completed** | `completedAt` is set | graded: its evidence sets the verdict; a failure after completion is a regression | audited |
| **In progress** | its stage is reached, `completedAt` is not set | measured and shown, never counted in the verdict | not audited unless named |
| **Later** | its stage is not reached | shown as later | not audited |

A completed Target whose `verifiedAt` or `auditedAt` is missing or older than its `completedAt` is **stale**: the Evidence shows *not verified since* or *not audited since*. Changing a completed Target's work again (a fix, a new requirement in the slice) clears nothing: its `completedAt` is set anew when the change is done, which makes its verification and audit stale until they run again.

**Only dates, never statuses.** Whether a Target passes is the Evidence's, measured each run; the file records only when each thing last happened, so it cannot claim a pass the Evidence does not show.

## Keeping it

- The agent sets `completedAt` when a Target's work in the slice is done and its own verification passes (`mde verify --target <id>`, in the loop of [How a stage runs](../../strategy/guided.md#how-a-stage-runs)), says so in [Status](status.md), and never sets it for work that is not done, or does not pass, to get it graded. It never writes `verifiedAt` or `auditedAt` by hand.
- `stage` moves when the user proceeds to the next stage ([`mde proceed`](../../commands/proceed.md)).
- A new slice is added, as the last, when the user starts one: its scope and its first stage; the dates of the earlier slices stay as history.
- `targets`, `leftOut`, and `scope` change only as the [Goal](goal.md#keeping-the-goal-in-step) does, agreed with the user.
- Git keeps the history of the file.
