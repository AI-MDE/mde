# Strategy

How the work on an application is run: in which stages, under which controls, and how strictly. There is one Strategy; a project chooses its **rigor**, `soft` or `strong`, in `work/current/README.md`. Read this page in full, then the stage file for the work at hand. What each kind of output must contain and pass is defined by its [Targets](../targets/README.md), not here.

## Rigor

- **soft** — Momentum first, for solo work, prototypes, and exploration. Controls are advisory: note a gap when it is noticed, keep working, and let the user decide when to close it. Only the Architecture choice and the release block.
- **strong** — Specification-driven, for teams that want explicit control, review, traceability, and verification before consequential work proceeds. Controls block until satisfied or explicitly waived by the user.

Both rigors keep every gap visible. Soft relaxes *when* a control is satisfied, never whether a gap is shown.

## Control principle

Stages are not a fixed linear workflow: work may iterate, revisit earlier knowledge, or change direction, and one step may touch several stages. A control applies when the work it guards is attempted. If its condition is not met, do not silently bypass it: say what is missing and help the user resolve it. The user may waive a control explicitly; record the waiver with the current work.

## Stages

| Stage | Covers | Targets |
|---|---|---|
| [Requirements](requirements.md) | What the application means, needs, and allows | requirements |
| [Architecture](architecture.md) | Goal, architecture, and technology stack; the Targets in scope | architecture |
| [Design](design.md) | How the requirements are realized | application design, API design, UI design, persistence design |
| [Build: backend](build-backend.md) | Server, API, persistence, integrations | API, persistence, server, integration, dev setup, run app |
| [Build: frontend](build-frontend.md) | User interface | web UI, prototyping |
| [Testing](testing.md) | Proving the behavior | testing, evidence |
| [Release](release.md) | Review, documentation, deployment, release | documentation, deployment, evidence |

## Step loop

A step is a completed unit of work: requirements captured, a concept designed, a feature built, a defect fixed.

1. **Before** — from the Targets in scope (recorded in `specs/architecture/`, see [Architecture](architecture.md)), take those whose *applies when* matches what this step produces. A step that adds an endpoint and its table takes API and persistence.
2. **While building** — follow those Targets and the control of the stage the step belongs to.
3. **At the end** — check the Targets' checks, run `mde verify` when the step changed the application, and record each failure as a [Finding](../metamodel/work/finding.md) in `work/current/findings.md`.
   - soft: check what matters for the step's risk; a failure is fixed or recorded, and work continues.
   - strong: check every applicable check; do not treat the step as complete while one fails or is missing, unless the user waives it.
4. **Commit** — one commit per step, saying what it did and which Specs it touched. A commit that knowingly includes a recorded gap or waiver says so.

Fix a failure in the concept or code that owns it; never hide it with compensating metadata.

## Findings and questions

**Questions** (`work/current/questions.md`, [Questions](../metamodel/work/questions.md)) hold what the work needs from the user:

- Add a question when work depends on information the user has not given. Never invent the missing business policy: ask, and state the default assumed meanwhile.
- Keep open questions visible; never resolve or delete them silently.
- When the user answers, or asks to proceed ([Go](../commands/go.md)), put the resulting knowledge in the owning Spec, then move the entry under `## Resolved` with the outcome. Carry unresolved questions forward when the current work is archived.
- Whether open questions block further work is decided by the rigor: soft continues on the stated default; strong waits for an answer on anything that would otherwise become implementation behavior.

**Findings** (`work/current/findings.md`, [Finding](../metamodel/work/finding.md)) hold what verification found:

- Record every failure, gap, or violation the step loop or a review finds; never fix one silently and forget it happened.
- A finding stays open until it is fixed and the evidence shows it, or the user accepts it. Only the user accepts a blocking finding, and the acceptance says why.
- A release needs every blocking finding fixed or explicitly accepted. Completed current work moves to `work/history/` with its findings.

## Review

A review needs a scope, reviewable artifacts or results, and the evidence for them; findings, feedback, and decisions go under `work/current/reviews/`. Notes made during the work go under `work/current/notes/` and may reference a review. If a review sends work back, make the changes, re-run the controls they affect, and review again.

- soft: a quick look and a go/no-go is enough where the stakes are low; a formal review only when the user asks for one.
- strong: consequential work is reviewed before it is accepted.

## Work and durable knowledge

- `work/goal.md` holds the evolving Goal; `work/current/` the active work (status, questions, findings, reviews, notes); `work/history/` completed work worth keeping.
- `specs/` holds durable application knowledge. Work may create or change Specs: Specs record what is known, Work records what was done and why.

## User authority

The user controls the project: they may waive a control, change the rigor, or change this Strategy. Never infer a waiver from silence, urgency, or the ability to continue technically; make the missing control visible and get explicit direction.
