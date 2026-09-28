# MDE Context-Sensitive Workflow

MDE presents workflow commands as a context-sensitive action menu. It should not
show a complete lifecycle checklist when some commands are not relevant to the
current application state.

The available actions are determined by the current application, Git branch,
active plan, review state, and release state.

## Core Model

MDE separates the workflow container from the unit of work:

- A Git branch is the technical container for unfinished work.
- A plan describes one intended change or stage of work.
- A Change Set is the coherent set of completed changes prepared for review.
- A review assesses the Change Set.
- `main` represents the accepted application state.

Only one plan is active at a time. A branch may contain several completed plans,
but release should only be available when the branch contains completed,
reviewed changes ready to merge.

## Project Stages

Common MDE stages can be started as plans:

| Stage | Example command |
|---|---|
| Start working branch | `mde start branch <branch-name>` |
| Capture requirements | `mde start Capture business requirements: <details>` |
| Produce design | `mde start Produce full application design specs` |
| Build prototype | `mde start Produce a full application UI prototype` |
| Prepare build environment | `mde start Prepare development environment` |
| Build backend | `mde start Build application backend` |
| Build frontend | `mde start Build application frontend` |
| Test | `mde start Produce and execute e2e tests` |
| Package/review | `mde review branch` |
| Release | `mde release branch` |

These stages are examples, not a mandatory sequence. The user may start a plan
for any coherent intent.

## Command Selection Model

The framework calculates:

```text
available actions = commands allowed by current state
recommended action = most likely next command
```

Running `mde` without arguments opens a small command adviser:

- Show one recommended next action prominently.
- Show only currently valid alternatives.
- Hide commands that cannot apply.
- Disable an action only when explaining why it is unavailable provides useful
  guidance.
- Display the CLI command beneath its friendly action label.

This makes the interface a state-driven command palette rather than a static
menu.

## State: Application Initialized on Main

```text
MDE - employee-management
Branch: main

Current state:
The application is initialized. No working branch is active.

Recommended next step:

-> Start a working branch
   mde start branch <branch-name>
```

Rules:

- Work that changes specifications, implementation, tests, or durable knowledge
  should happen on a working branch.
- Release is unavailable on `main` because there is no branch Change Set to
  release.

## State: Working Branch, No Active Plan

```text
MDE - employee-management
Branch: performance-reviews

Current state:
A working branch exists. No plan is active.

Recommended next step:

-> Describe the next change
   mde start <intent>

Other actions:

   Review completed branch work
   mde review branch
```

Rules:

- `mde start <intent>` creates a draft plan.
- `mde review branch` is available only if the branch has completed changes.
- `mde release branch` remains unavailable until review accepts the Change Set.

## State: Plan Is Draft

```text
Plan: Add performance reviews
Status: Draft

Recommended next step:

-> Evaluate the proposed plan
   mde evaluate

Other actions:

   Add details
   mde start <additional intent>

   View the plan
   mde show
```

Rules:

- Draft plans may be clarified or expanded.
- Evaluation should summarize scope, expected impact, affected durable
  knowledge, risks, and verification needs.

## State: Plan Is Evaluated

```text
Plan: Add performance reviews
Status: Evaluated

Recommended next step:

-> Apply the plan
   mde go

Other actions:

   View the evaluated plan
   mde show

   Re-evaluate after changes
   mde evaluate
```

Rules:

- `mde go` performs the evaluated work.
- If new durable knowledge is discovered while applying the plan, reconcile it
  into the appropriate requirements, architecture, design, implementation
  contract, test, or workflow artifact.

## State: Plan Is Completed

```text
Plan: Add performance reviews
Status: Completed

Recommended next step:

-> Review the completed branch work
   mde review branch

Other actions:

   View completed work
   mde show

   Start another change
   mde start <intent>
```

Rules:

- Completed work should be verified before review.
- The branch may accumulate more than one completed plan before review if those
  plans belong to one coherent Change Set.

## State: Review Open

```text
Change Set: performance-reviews
Review: Open

Recommended next step:

-> Address review comments or wait for review decision
   mde show

Other actions:

   Add review note
   mde review note <details>

   Request AI review
   mde review ai
```

Rules:

- Reviews may include AI review, internal human review, or external review.
- Review findings should identify the relevant files, concepts, commits, or
  generated artifacts.
- Durable findings must be reconciled into the appropriate source artifacts,
  not left only as comments.

## State: Review Requires Changes

```text
Change Set: performance-reviews
Review: Changes requested

Recommended next step:

-> Continue work on the branch
   mde start <intent>

Other actions:

   View review findings
   mde show
```

Rules:

- Requested changes return the branch to work.
- The AI records the revision work, updates `work/next.md`, reconciles affected
  durable knowledge, reruns needed checks, and refreshes the Change Set.

## State: Review Accepted

```text
Change Set: performance-reviews
Review: Accepted

Recommended next step:

-> Release the branch
   mde release branch

Other actions:

   View changelog
   mde show
```

Rules:

- Release merges the accepted Change Set into `main`.
- After release, `main` represents the accepted application state.
- The working branch state should be closed after the release completes.

## Friendly Command Labels

| Command | Friendly label |
|---|---|
| `mde init-app` | Initialize application |
| `mde start branch <branch-name>` | Start working branch |
| `mde start <intent>` | Describe a change |
| `mde evaluate` | Evaluate proposed plan |
| `mde go` | Apply the plan |
| `mde show` | View current work |
| `mde review branch` | Review branch Change Set |
| `mde review ai` | Request AI review |
| `mde review note <details>` | Add review note |
| `mde release branch` | Release the branch |

The friendly action is presented first and its underlying CLI command second.
This lets new users follow the workflow without memorizing commands while
keeping the actual commands visible to experienced users.

## Timeline Demo Events

A workflow timeline should be able to show:

- branch created;
- goal recorded;
- plan drafted;
- plan evaluated;
- work applied;
- specification changed;
- implementation changed;
- test or verification artifact added;
- validation, verification, audit, or build run;
- Change Set packaged;
- review opened;
- review comment added;
- changes requested;
- revision pushed;
- review accepted;
- branch released to `main`;
- branch closed.
