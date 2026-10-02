# Strategy

How the work on an application is run. The current Goal identifies the intended result; Current Work records the selected Method-owned Strategy. Choose [Prototyping](prototype.md) for a Prototype Goal or this **Guided Strategy** for a Build Goal. A different Goal may select a different Strategy without rewriting the Meta-model. The user confirms the choice; a suggested Goal does not silently change it. Read only the selected Strategy. Targets define output standards when that Strategy selects them.

## Guided Strategy: rigor

- **soft** — Momentum first for guided work. Controls are advisory: note a gap when noticed and keep working. The Architecture choice and release still block.
- **strong** — Specification-driven, for teams that want explicit control, review, traceability, and verification before consequential work proceeds. Controls block until satisfied or explicitly waived by the user.

Both rigors keep known gaps visible. The Guided Strategy selects applicable Targets; the stack lists candidates, not obligations independent of Strategy. Soft relaxes *when* a control is satisfied, never whether a known gap is shown. The Prototyping Strategy selects no Targets by default.

## Control principle

Stages are not a fixed linear workflow: work may iterate, revisit earlier knowledge, or change direction, and one step may touch several stages. A control applies when the work it guards is attempted. If its condition is not met, do not silently bypass it: say what is missing and help the user resolve it. The user may waive a control explicitly; record the waiver with the current work.

## Stages

| Stage | Covers | Targets |
|---|---|---|
| [Requirements](requirements.md) | What the application means, needs, and allows | requirements |
| [Architecture](architecture.md) | Goal, architecture, and technology stack; the Targets in scope | architecture |
| [Design](design.md) | How the requirements are realized | application design, API design, UI design, persistence design |
| [Build: backend](build-backend.md) | Server, API, persistence, integrations | API, persistence, server, integration, dev setup, run app |
| [Build: frontend](build-frontend.md) | User interface | web UI |
| [Testing](testing.md) | Proving the behavior | testing, evidence |
| [Release](release.md) | Review, documentation, deployment, release | documentation, deployment, evidence |

## Step loop

A step is a completed unit of work: requirements captured, a concept designed, a feature built, a defect fixed.

1. **Before** — from the selected Targets in scope (recorded in `specs/architecture/`, see [Architecture](architecture.md)), take those whose *Applies when* matches what this step produces. A step that adds an endpoint and its table may take API and persistence.
2. **While building** — use those Targets and the control of the stage the step belongs to. Make known gaps visible, but a work step need not complete Target Checks or run `mde verify` before it can be committed.
3. **At the end** — record work done and known gaps in Current Work. A commit may contain work awaiting verification; say so rather than calling it passed. Checks and Evidence are produced in a dedicated verification activity requested by the user or required before a guided release.
4. **Commit** — commit coherent work with its Specs references. A commit containing a known gap or waiver says so.

Fix a failure in the concept or code that owns it; never hide it with compensating metadata.

## Findings and questions

**Questions** (`work/current/questions.md`, [Questions](../metamodel/work/questions.md)) hold what the work needs from the user:

- Add a question when work depends on information the user has not given. Never invent the missing business policy: ask, and state the default assumed meanwhile.
- Keep open questions visible; never resolve or delete them silently.
- When the user answers, or asks to proceed ([Go](../commands/go.md)), put the resulting knowledge in the owning Spec, then move the entry under `## Resolved` with the outcome. Carry unresolved questions forward when the current work is archived.
- Whether open questions block further work is decided by the rigor: soft continues on the stated default; strong waits for an answer on anything that would otherwise become implementation behavior.

**Findings** (`work/current/findings.md`, [Finding](../metamodel/work/finding.md)) hold what verification found:

- Record failures, gaps, or violations found during verification or review; keep known unresolved gaps visible during work.
- A finding stays open until it is fixed and verified, or the user accepts it. Only the user accepts a blocking finding, and the acceptance says why.
- A release needs every blocking finding fixed or explicitly accepted. Completed current work moves to `work/history/` with its findings.

## Review

Reviews and annotations come from the user, in the Workbench: a [Review](../metamodel/work/review.md) (`work/reviews/<id>.json`) marks pages between two commits as needing change or clarification, with a note; an [Annotation](../metamodel/work/annotation.md) (`work/notes/`) attaches a request to a document or a page element. The agent never writes them. It reads the open ones, makes the requested changes, answers clarifications in the Specs or `questions.md`, records what it could not resolve as Findings, and marks annotations done with where the change went. If a review sends work back, make the changes, re-run the controls they affect, and the user reviews again.

- soft: a quick look and a go/no-go is enough where the stakes are low; a formal review only when the user asks for one.
- strong: consequential work is reviewed before it is accepted.

## Work and durable knowledge

- `work/` holds only what [Current Work](../metamodel/work/current-work.md#location) lists: the Goal, the current work's README, status, questions, findings, and release notes, the latest method-update report, the user's reviews and annotations, and `work/history/` for completed work worth keeping.
- `specs/` holds durable application knowledge. Work may create or change Specs: Specs record what is known, Work records what was done and why.
- Nothing else goes in `work/`:
  - **Scripts**: a one-off script the agent writes to make a change is temporary; delete it once it has run (or use a temporary folder outside the project). A script worth keeping is part of the application, in the App area, declared as a project operation.
  - **Test output and logs**: they are evidence, written to `evidence/` by `mde verify` and the test suites; anything else is not kept.
  - **The agent's own analysis** (an impact assessment, a recheck, a reconciliation): its conclusions go in `findings.md` and `status.md`, briefly; never as separate reports.
  - **Durable knowledge**: decisions go in `specs/design/design-decisions.md`, requirements in the requirements Specs; never in a notes file.
  - **Copies** of Specs, Method files, or earlier versions: Git keeps history.

## User authority

The user controls the project: they may waive a control, change the rigor, or select another Strategy as the Goal changes. Never infer a waiver from silence, urgency, or the ability to continue technically; make the missing control visible and get explicit direction.
