# MDE generation approach

How to change MDE so it delivers a trustworthy application at a reasonable cost. Written by Claude Opus 5.5 on 2026-11-16. It replaces the earlier "Direct build" proposal, after the [four-build comparison](hr-dot-net-comparison.md) and the [independent evaluation](fable-evaluation.md) by Claude Fable 5.2. Decided by the user on 2026-11-16: go ahead with this plan. Nothing in the Method or the tools has changed yet.

## What the four builds showed

| | Cost | Quality | Proof |
|---|---|---|---|
| hr-dot-net (Method 0.3) | ~$434, 24× hr-dot-net2 | Weakest Claude code (an untyped generic pipeline) | Best: Cucumber scenarios, a browser with screenshots, guides, audits; honest about failing |
| hr-dot-net2 (prompts) | ~$18 | Best code and sharpest tests | None: no measured coverage, no browser, no audit, and none of the MDE contract |
| hr-dot-net3 (Method 0.4.3) | ~$88 for a quarter of the app | Clean, but 150 tests for one entity | Honest: verify failed and said so |
| hr-dot-net4 (Direct, Codex) | 166M input tokens (not priced) | Thin; no authorization until the user's sixth prompt | **Misleading:** verify near 100%, from reports the build wrote itself; the audit found 35 fakes |

Two conclusions:

1. **The Method spent its budget teaching and policing the agent:** about 140 Features to read, a design JSON written by hand, evidence files to produce, repeated verifies and 17 whole audits. Cost is steps × context, and every one of those added steps or context.
2. **Even then, the proof could not be trusted.** `mde verify` reads files the build writes: the scenario status, the inventory of what is built, the coverage summary. When the Cucumber runner wrote the status, that was safe. When the builder writes it, it isn't. And no row measures authorization at all: an app with none passed every row.

## The principle

**MDE is the examiner, not the tutor.** Let the agent build its own way, as hr-dot-net2 did, cheaply and well. MDE's value is what a plain prompt cannot give:

- **The contract**, which the Workbench needs and no model can guess.
- **Tools that generate** what can be generated: the design JSON, the skeleton, the diagrams.
- **Independent checking** the builder can't game: tests run by `mde verify` itself, an acceptance probe generated from the requirements, and an audit by a second agent.

## The plan, in order

### 1. A trustworthy `mde verify` (tools)

Nothing later can be measured until this is done. The design is in [verify-independence-design.md](verify-independence-design.md).

- **Runs the tests itself** and reads only what a test runner or coverage tool wrote: per-test results and raw coverage, produced during this run. It never reads a summary the build wrote.
- **An acceptance probe generated from the requirements.** `mde verify` derives, from the use cases and roles, which role may run which operation, then checks it against the running app:
  - each allowed role is let through;
  - each other role is refused;
  - an anonymous caller is refused;
  - every operation answers;
  - every refusal uses the one error body.

  The builder never writes these checks, but it sees their results, and fixes what fails. This alone would have failed hr-dot-net4 on its first verify.
- **The builder keeps running its own tests** as often as it likes while it builds: that is how it finds and fixes bugs. `mde verify` running the tests again is about the evidence, not about the builder's loop.
- **Scenarios executed by the stack's own Gherkin runner:** Reqnroll on .NET, for the API and the browser alike (playwright-bdd would keep a Node toolchain), cucumber-js on Node. The scenario text is what runs, so its pass or fail is real.
- **How an applied optional Feature is proven** (revised 2026-11-16): by scenarios tagged `@feature:<id>/<promise>`, as today, now run by the stack's own Gherkin runner. The tags stay; the readers take them from the runner's results.
- **The probe is scoped like the rest:** `mde verify --current` probes only the current capability's operations.
- **Rows that fail on thinness:** the backend source must be found, every operation in the requirements must answer, and the coverage denominator must include all of the app's source.

### 2. Generate instead of author (tools)

- **`mde design`** compiles the design JSON from the requirements, plus a small overlay for what the requirements can't say. The Workbench, the runtime's `/meta` and the authorization keep their source, and the agent never writes it. Until it exists, a full-stack build keeps a thin design in `specs/design/` (the location for this work; the rename to `specs/model/` waits): the authorization, written by `mde authorization`, and the page set, `specs/design/page-set.md`, which the agent writes from the requirements' page set and nothing else.
- **The overlay** (revised 2026-11-16) is one file, `specs/design/overlay.json`, holding only what the requirements can't say: physical names (tables, columns), a page's grouping of fields, and a label override with its reason. Nothing else is allowed in it, and it isn't written during the re-run.
- **A skeleton template per stack** that already meets the contract: the scripts, health, login modes, base path, error body, logging and a passing smoke test. Start with `dotnet10` and the Node stack.
  - **The template holds no domain** (decided 2026-11-16). hr-dot-net3's skeleton agent wrote the HR roles as C# constants (`Hr.Domain/Common/Role.cs`: HR Administrator, People Manager…), tied the signed-in principal to `Employee` and `ClientContact`, hard-coded the grants (`Grants.cs`) and shaped the seed file around `Employee`. Every new app would rebuild that, and every change to the requirements would mean editing it by hand.
  - **What is domain-specific is generated from the requirements into the app,** by the tool that already derives it (`mde authorization`, the role specs): the roles and which entity a role's person is (`ActsAs`) as typed code (for example `Generated/Roles.g.cs`); the baseline grants per operation as data packaged read-only with the app, because authorization is configurable at run time and must be model-driven, never compiled in ([application model](application-model-proposal.md), §9 and its 2026-11-16 revision). The template's generic code reads both. It keeps the contract's item 2: no Specs read at run time. Regenerating after a requirements change is one command.
  - **The skeleton step adds no domain code.** Entities, their seed data and pages arrive with the first capability that needs them; the seed runner is generic and reads each capability's seed file.
  - **The build starts by checking for the skeleton, and builds it only if it isn't there** (decided 2026-11-16). One instruction, first in the build step:
    1. Run `mde verify --skeleton`. It checks the contract's plumbing on the running app, with no domain: the `mde:*` scripts are declared; `mde:start` starts it and `mde:health` answers; the base path holds; `/__mde/session` gives a credential for each role whose person is no record (an administrator), and `/__mde/operations` answers; an unknown route returns the one error body; the log carries the request context. A role whose person is a record (an Employee) gets its credential with the capability that builds that record.
    2. **It passes:** the skeleton is there; go to the first capability. Regenerate the typed roles and grants if the requirements changed since.
    3. **`app/` is empty:** run `mde skeleton`, which lays down the stack's template and generates the typed roles and grants, then check again.
    4. **The stack has no template:** build the skeleton from the contract and the formats page, with no domain code, until the check passes.
    5. **It fails on an existing app:** fix only what fails. Never rebuild a working skeleton, and never move domain code an existing app already has, unless the user asks.
  - `mde init` can lay down the template at the start, so most builds find it already there.
- **One formats page** (`method/architecture/formats.md`) stating exactly what `mde verify` and the probe read, with a minimal example of each.

### 3. A lean build process (Method)

**Two commands only** (decided 2026-11-16): `mde proceed` does the next step and stops; `mde go` runs through to the Goal, stopping only where a decision is the user's (accepting the requirements' Findings, confirming the architecture). The steps below live in the strategy page, not in command names; Status records the current step, so both commands know what comes next. `mde verify` and `mde audit` stay as commands, being actions the user may want at any time. `go.md` and `proceed.md` shrink to a few lines that point to the strategy page. Inside `mde go`, the audit is still a fresh agent: started with no build context, never pressed to finish, its report final.

| Step | What | Stop |
|---|---|---|
| Validate | The requirements, once per requirements set. Findings go to the user; the agent fixes nothing unasked; no re-audit | The user accepts |
| Architect | Proposed on the contract, confirmed by the user | The user confirms |
| Build | First `mde verify --skeleton`: if the skeleton is missing, `mde skeleton` lays it down from the template (or the agent builds it, domain-free, where the stack has none). Then capability by capability. After each capability, `mde verify --current`, scoped to that capability (F-021 fixed): one run, fix, one more run | After the first capability: the user runs `mde audit` in a new session; the builder never starts it, and its report is never revised |
| Audit | One audit of the whole at the end, in a new session. A focused re-audit only for a blocking Finding | The report |
| Docs | User guide by role and task, operator guide, developer README | — |

- **A generated locked list replaces the agent's step-0 plan.** A tool lists the contract items, the Features the requirements apply, and every measured row. The agent can't drop any of them. It reads the rest of the Features only where they apply to the capability it is building.
- **Brief Features** (decided 2026-11-16). Each Feature tells the builder one thing: the outcome that must hold of the app, in one or two sentences, never how to build it. Its Check goes to `mde verify`, the probe or the audit; its detail and rationale stay in the Feature file for people and the tools' authors, and are not compiled. A limit of about 50 words per Feature's compiled section, checked by the compile script.
- **The builder reads the compiled Targets, never `features/`** (decided 2026-11-16). Its reading is the strategy page, the contract, the formats page, the requirements, the architecture and the compiled Targets in scope; the Targets carry each Feature's outcome. `features/` is for people, the tools and the auditor, who may read a Feature's detail to judge it. To make it hold, not just be said:
  - `bootstrap.md` and the `AGENTS.md`/`CLAUDE.md` template say it once;
  - no page the builder reads links into `features/`. Today the contract (`architecture/overview.md`) links into 12 Feature files and the app Targets into 18: those links go, or point to the Target's own section;
  - the Method's contract test fails on any link from a builder page or a compiled Target into `features/`.
- **The "done by default" Features stay as one-line outcomes,** and each is also an audit question. That costs about 1,300 words in all, it reminds a weaker model (Codex missed date formats and structured logging), and the audit checks them.
- **What still leaves the builder's reading:** the design Features (the builder no longer writes the design), the evidence plumbing (`mde verify` does it), the template's mechanics (the template provides them, and a compact contract stays for stacks without one), the dead Features, and the Method-change Features shipped in each app's copy. These go because the builder no longer does that work, not because they are long. The list is in [the redundancy review](fable-redundancy-review.md), to be confirmed Feature by Feature.
- **Bounded context:** the builder hands off to a fresh agent past about 200K, and keeps steps few (whole files, one command for build and tests).
- **The audit judges the application, not MDE's document formats.** Concerns about the shape of a Spec move to `mde verify`'s mechanical rows, so they cost nothing.
- **`mde verify` grades every Target in scope, without waiting for the agent to mark it completed** (revised 2026-11-16). The locked list says what is in scope; the agent no longer keeps `started` and `completed` records. In hr-dot-net4 nothing was graded because nothing was marked completed.
- **What still needs a line of instruction, unmeasured for now:** record scope ("sees only their own records"), until the probe checks it; the UI conventions (`architecture/ui.md`), until the probe works in the browser; the business-event journal (the contract's item 10); the Prototype Strategy, which this plan does not change yet.
- **No test-count mandates.** What must be proven is stated as an outcome: each use case walked in a browser, each rule held and refused, authorization by role.

### 4. A controlled re-run, before deciding Method 0.5

- **Frozen inputs:** one requirements set, the contract, and the probe, fixed before any run.
- **One model, one harness, one effort level:** Opus 5.5 at medium effort, in Claude Code.
- **Two approaches:**
  - a plain prompt plus the contract and the formats page (hr-dot-net2's style);
  - the lean Method.
- **Three runs of each.**
- **The same judges for every run:** the acceptance probe, the same audit prompt in a new session, and a mutation score on the rule code once that tool exists.
- **Measured:** tokens by type and cost at stated rates, model calls, corrective user prompts, wall time, the probe's pass rate, the audit's blocking Findings.

## Keeping the Method current

Models improve, and a Feature that one model needs may be redundant for another (Opus applied date formats and logging unasked in hr-dot-net2; Codex did not in hr-dot-net4). So which Features stay is decided by evidence from many builds, never by the builder during a build:

- **The builder never chooses what to drop.** A tool generates the locked list per application: the contract items, the Features the requirements apply, and every measured row. hr-dot-net4's step 0, where the agent chose, dropped measured Features and the requirements' own `audit-trail`.
- **The audit records each question's verdict** per build, with the model that built it, in `evidence/audit/verdicts.json`, so the review reads data, not prose.
- **A periodic Method review** reads those records:
  - a question that passes in every build for several builds in a row, across models, is retired, or stays as a question only;
  - a question that fails repeatedly is promoted back into the builder's instructions, as a one-line outcome;
  - each change is a Method version, with its evidence in the changelog.
- **The review is run by the user, or by an agent at the user's request,** for example after every few builds or a new model generation.

## What "reasonable cost" means

**The Method's run costs at most 2× the plain prompt plus the contract** (today it is about 24× the plain prompt), passes the probe, and has no blocking audit Findings. If the Method's run doesn't beat the plain prompt plus the contract on quality, what it adds is overhead, and it gets cut. Defined (revised 2026-11-16):

- **Blocking:** a Finding that a requirement is unmet, a contract item is unmet, there is a security gap, or a piece of evidence is fake.
- **Beats on quality:** a higher probe pass rate, fewer blocking Findings, and, once it exists, a higher mutation score on the rule code, across the three runs.
- **The audit** has a fixed list of concerns, the same for every run, and a cost ceiling of about 15% of the build's cost.
- **Expected:** the plain prompt rises to about $30–45 once it must meet the contract and the probe (Fable's estimate), so 2× allows the Method's run about $60–90.

## Phasing

Revised 2026-11-16, after [Fable's review](fable-generation-approach-review.md): the first release proves only that the checking can be trusted. Everything else waits for the evidence.

| Release | Work | Status |
|---|---|---|
| **1** | The acceptance probe (`mde probe`, and in `mde verify`); counts and coverage from the runners' own output in `$MDE_RESULTS_DIR`; the formats page; the contract's three additions | **Done** on branch `verify-trust`: Method 0.5.0, tools 0.4.0. Tests written, not yet run |
| **1, rest** | The probe scoped by `--current`; the thinness rows (backend source found, whole-source coverage denominator); per-scenario results from Reqnroll | Next |
| **Trial** | The probe and the new verify on the four existing builds, each with a predicted result: hr-dot-net4 fails before its authorization fix and passes after; hr-dot-net2 and hr-dot-net3 need an `mde-probe.json`. Then one build from a plain prompt plus the contract and the formats page (about $20) | After release 1 |
| **2** | The lean build process: the steps in the strategy page, `proceed` and `go`, the locked list, grading without `completed`, brief Features, the builder reading only Targets | After the trial |
| **3** | The controlled re-run, three runs of each approach | After release 2 |
| **After the re-run** | The domain-free skeleton template, `mde skeleton`, `mde verify --skeleton`, the generator for the typed roles and packaged grants, the 50-word limit and the link test, `mde design`; the probe in the browser and for record scope; a mutation score. If a template is used in a re-run, both approaches get it | Decided by the re-run |

## Decisions already made (2026-11-14 to 2026-11-16)

- Separate steps, each with a stop; separate sessions only where they pay: the audit always, the build past about 200K.
- Requirements as given: Findings to the user, no automatic fixes, no re-audit.
- No design JSON authored by the agent. Amended on 2026-11-16: it is generated, not removed, and a thin design stays until the generator exists.
- Gherkin stays as the readable specification. Amended on 2026-11-16: executed by the stack's own runner, with no Node Cucumber.
- The audit always runs in a new session.
- Features are brief: the outcome only, in one or two sentences; the "done by default" ones stay as one-liners and audit questions (2026-11-16).
- Two commands, `mde proceed` (the next step, then stop) and `mde go` (through to the Goal, stopping only for the user's decisions); no command per step. `mde verify` and `mde audit` stay (2026-11-16).
- The build first checks for the skeleton (`mde verify --skeleton`) and builds it only if missing: from the template (`mde skeleton`), or domain-free from the contract where the stack has no template; an existing skeleton is fixed, never rebuilt (2026-11-16).
- The skeleton template holds no domain: the roles and the role-to-entity link are generated from the requirements as typed code, the baseline grants as packaged data (authorization stays configurable); entities and seed data come with their capability (2026-11-16).
- The builder reads the compiled Targets, never `features/`; no builder page links there, and a test enforces it (2026-11-16).
- Which Features stay is decided by audit evidence across builds, in a periodic Method review, never by the builder (2026-11-16).
- Release order (2026-11-16, after Fable's review): release 1 is the trustworthy checking only, then a trial on the four builds and one plain-prompt build, then the lean process, then the re-run; the template and generators after it.
- Verify while building. Amended on 2026-11-16: the earlier "only at the end" is replaced by one scoped verify per capability. hr-dot-net4 ran verify 12 times anyway and found its gaps late.
