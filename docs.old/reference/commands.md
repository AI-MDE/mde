# Commands

This is the Release 1 command reference for MDE.

MDE commands are intentionally small. Most work happens through conversation with an AI agent that has loaded the MDE method.

## Main Workflow

```text
mde init-app
mde start branch <branch-name>
mde start <intent>
mde evaluate
mde go
mde show
mde review app
mde release branch
```

## Repository Commands

### `mde init-app`

Initializes MDE support in an application repository.

```bash
mde init-app
```

Creates or refreshes the local MDE method files and expected project structure.

### `mde start-workbench [project]`

Starts the optional Workbench for review and navigation.

```bash
mde start-workbench
mde start-workbench ./my-app --serve
```

The Workbench is a companion tool. It is not required for the method to work.

## Branch Commands

### `mde start branch <name>`

Creates a working branch for one or more plans.

```text
mde start branch hr-system
```

A branch is a release container. Plan execution happens on a branch; release happens at the branch level.

### `mde release branch`

Releases completed branch work back into the released line.

```text
mde release branch
```

The branch should contain completed and reviewed plan work before release.

## Plan Commands

### `mde start <intent>`

Starts a new plan from the user's intent.

```text
mde start Build an internal HR system for a consulting company.
```

The AI clarifies intent, identifies scope, and prepares the plan for evaluation.

### `mde evaluate`

Evaluates the current plan.

Evaluation defines impact in terms of rules, targets, tasks, planned artifacts, validation expectations, and write boundaries.

Evaluation may write plan artifacts such as impact, tasks, manifest entries, and evaluation records. It should not complete the target implementation work.

### `mde go`

Executes the evaluated plan.

`mde go` generates or updates artifacts, validates the result, repairs confirmed defects within scope, records evidence, refreshes manifests, and commits the proven set on the current branch.

### `mde show`

Shows the current MDE state, including active branch, active plan, and relevant plan status.

```text
mde show
```

### `mde review app`

Opens or prepares the application review experience.

```text
mde review app
```

This is typically used with the Workbench.

## Write Boundary Summary

| Command | Purpose | Writes |
|---|---|---|
| `mde start branch` | Create release branch | Git branch |
| `mde start` | Start plan discussion | Plan draft files |
| `mde evaluate` | Define impact and task pipeline | Plan evaluation artifacts, planned manifest entries, tasks |
| `mde go` | Execute approved plan | Specs, source, tests, docs, manifest, evidence, commit |
| `mde release branch` | Release branch work | Release records and merge/release changes |

## Command Philosophy

Commands are control points. They do not replace conversation.

The user expresses intent; the AI applies the method; commands mark important lifecycle transitions.
