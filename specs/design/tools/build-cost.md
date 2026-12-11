# Build cost: `mde cost`, and how builds are compared

What building an application cost, measured the same way for every build, so that builds made by
different approaches can be compared. Introduced in tools 0.4.46 for the hr-runtime trial (below).

## The measure

| Decision | Choice | Why |
|---|---|---|
| Source | the coding agent's own transcripts (Claude Code: `~/.claude/projects/<the folder, encoded>/`) | they record every model call with its token counts; nothing else does |
| What is read | every session of the project's folder **and every subagent** (`<session>/subagents/*.jsonl`) | the first comparison left the subagents out and reported $261 for a build that cost about $434 |
| Counting | each model call once, by its message id; a streamed message (written once per content block) is taken with its final output count | the same message appears several times in a transcript |
| Price | once, at fixed rates per million tokens: input $5, output $25, cache read $0.50, cache write $6.25 (5 minutes) and $10 (1 hour) | the rates that reproduce the earlier figures (work/current/fable-evaluation.md); inferred, not checked against a price list. A comparison needs the same rates, not the current price |
| Also reported | model calls, the person's prompts (not tool results, background-task notices, slash-command output, interruptions or harness reminders), the models used, the time worked (gaps over 15 minutes left out) and the span | cost alone hides corrective prompts and waiting |
| Kept | `evidence/cost/cost.md` and `cost.json` in the project | Claude Code deletes transcripts after 30 days by default (`cleanupPeriodDays`): hr-dot-net's and hr-dot-net2's are already gone |

Checked against the one earlier build whose transcripts remain: hr-dot-net3 gives $87.70 (main
session $6.92; Employee records $49.89, skeleton $20.93, requirements $9.97), the figures of the
independent evaluation.

Not measured: Codex or other agents' transcripts (hr-dot-net4), which have another format.

## The command

```text
mde cost [project] [--transcripts <dir>] [--dry-run]
```

- Finds the agent's folder for the project (its path encoded, the drive letter in either case), or
  the folder `--transcripts` names.
- Prints the total, and writes `evidence/cost/` unless `--dry-run`.
- Exit code 2 when no transcript is found.

Code: `tools/src/cli/build-cost.ts` (`BuildCost`, `Transcript`, `TokenCounts`, `CostRates`); test:
`tools/src/workbench/test/build-cost.test.js`.

## A fair comparison

Two builds are compared only when these are the same, and written down before the run:

1. **The requirements**, copied unchanged (the first comparison had three different sets: 7,502,
   9,648 and 14,148 words).
2. **The model, its effort and the client** (Claude Opus 5.5, medium, Claude Code).
3. **The prompts:** one build prompt, fixed in the project's `work/build-prompt.md`; after it only
   "continue" or an approval. Any other prompt is a correction, and counted.
4. **The session:** a new one, in the project's folder, used for nothing else, so its transcripts
   are the build's and only the build's.

What differs is the approach under test.

## The hr-runtime trial

**The question:** does an application built as a thin layer on an open-source framework (the MDE
runtime: the design read as data, the AI writing only subclasses of the runtime's classes) cost less
than one built as full code, for the same requirements?

| | hr-dot-net2 (the baseline) | hr-runtime |
|---|---|---|
| Requirements | its `requirements/`, 55 files, 7,502 words | the same files, in `specs/requirements/` |
| Approach | full code: .NET 10, layered, PostgreSQL, chosen by the model | the runtime: `specs/design/` written by the AI, Entity Classes, React pages |
| Prompts | 3 | the fixed prompt, then "continue" |
| Cost | about $18, 73 steps (from the comparison; transcripts gone) | `mde cost` |

**Result (run 2026-12-09, measured by `mde cost`):**

| | hr-dot-net2 | hr-runtime |
|---|---|---|
| Cost | ~$18 | **$27.45** (1.5×) |
| Model calls | 73 | 101 |
| Prompts | 3 | 2: the prompt and one "continue", no correction |
| Lines the AI wrote | ~11,150 (C# 7,873, pages 1,492, tests 1,217, SQL 565) | ~5,720 (design JSON 3,505, backend 373, frontend 1,119, tests 723) |
| Login and authorization | a role header, "not production authentication" | real logins per role; authorization tested per role, through the API |
| Tests | its own | 145, reported passing; a one-off browser walk per role (not kept as tests) |

Where the money went, by phase:

| Phase | Calls | Cost |
|---|---|---|
| Learning the runtime: its docs and source, read whole with `cat` | 33 | $6.41, ending at a 309K-token context |
| The design, the Entity Classes, the seed | 22 | $8.48 |
| Tests, fixes, the frontend | 25 | $7.18 |
| A browser walk, fixes, the final test run | 21 | $5.37 |

- **Learning the framework is the largest cost.** It is $6.41 directly. Its 309K-token context is
  then re-read by each of the 68 later calls, about $10 more in cache reads. So it accounts for
  roughly $16 of the $27.
- **Tooling was small.** `npm install` cost $0.40 and the tooling files $0.17.
- **The design JSON is the largest output:** 3,505 lines, written by hand.
- **It found three runtime defects, and worked round them in its own design:**
  - the model loader overwrites transitions when one operation reaches more than two states;
  - the design schema is looked for at a path the tools' Method does not have, when the runtime is
    started directly;
  - an attribute is refused when the optimistic-concurrency Feature also adds it.
- **The 1-hour cache writes add $7.55.** The earlier builds mostly used 5-minute writes; at that
  rate this run would cost about $24.60.

**Reading:** one run at 1.5× the baseline cannot be told apart from the baseline. It did not show
the thin approach is cheaper. It did write about half the code, with real authorization, and it
needed no correction. The next run should cut the learning cost: a short guide to building on the
runtime instead of its source, and a starter. With those in place, the same trial runs again.

**The re-run, hr-runtime2** (set up 2026-12-09, `samples/hr-runtime2`): the same requirements and the same
rules of a fair comparison. What changes is what the framework now gives:
- the starter, already in the folder;
- the pages, drawn by `@omnibuilder/pages`;
- the guide, read instead of the source;
- the runtime's fixes.

The prompt is fixed in its `work/build-prompt.md`. It tests the trial's reading: that most of the cost was
learning the framework, writing pages, and tooling.

**Known limits of this trial:**

- The design JSON is written by the AI. It was one of the largest costs of hr-dot-net3; this run
  measures it on the runtime.
- The pages are written by the AI, not drawn by the page framework, which is not wired in yet.
- `mde probe` cannot test the application: the runtime does not yet serve `/__mde/session` and
  `/__mde/operations`. Quality is compared by its tests, its code and a review, not the probe.
- One run. A difference smaller than about 2× is within what single runs vary by.

## Two dimensions: the framework and the Method

**Proposed 2026-12-09** (the user: "we need to measure two dimensions, 1 rich/thin/no fw 2 rich/thin/no method").
The trials so far changed several things at once. hr-dot-net3 against hr-runtime differs in the Method, the stack
and the requirements, so its 3× says nothing about any one of them. From here, each run sits in one cell of a 3 × 3
grid, and two runs are compared only along one axis.

### The axes

| Level | **Framework**: what the AI writes | **Method**: how the AI is instructed |
|---|---|---|
| **None** | Everything, on a fixed full stack (.NET 10, layered, PostgreSQL, React; hr-dot-net2's) | One fixed build prompt; "Do not follow the MDE Method's process" (hr-runtime's) |
| **Thin** | The design JSON, Entity Classes, the seed, tests **and its pages**, on the MDE runtime's engine (hr-runtime's) | `mde init`'s pointers and the bootstrap, the Strategy, Targets and `mde verify --current`, in **one session**, with **no audits and no per-step sub-agents**; the Evidence is information, not a gate (Prototype's rigor) |
| **Rich** | The design JSON, Entity Classes, the seed and tests **only**: the starter, the App Runner, `@omnibuilder/pages` and the builder's guide do the rest (hr-runtime2's) | `mde go <goal>` under Guided: each step and capability in its own sub-agent, verified, the requirements and the first capability audited by a second agent, the Evidence Package |

### What the runs so far tell, per cell

| Framework \ Method | None | Thin | Rich |
|---|---|---|---|
| **None** (full code) | hr-dot-net2: about $18, 73 steps, from the earlier comparison; **not measured by `mde cost`**, its transcripts gone | – | hr-dot-net3: **$87.70** by `mde cost`, but with the longer requirements (14,148 words) and **stopped after 1 of 4 capabilities** |
| **Thin** (the engine) | hr-runtime: **$27.45**, 101 calls, 2 prompts, all 4 capabilities | – | – |
| **Rich** (engine, pages, starter, guide) | hr-runtime2: set up, not run | – | – |

So no cell is measured fairly yet but hr-runtime's. Its row partner hr-dot-net2 was measured another way, and its
column partner doesn't exist.

### The rules of each run

The rules of [a fair comparison](#a-fair-comparison) hold for every cell, with these fixed for the whole grid:

- **The requirements:** hr-dot-net2's set (55 files, 7,502 words), copied unchanged into `specs/requirements/`. Not
  hr-dot-net3's longer set.
- **The model:** Claude Opus 5.5, medium effort, Claude Code. A new session per run, in the run's folder, used for
  nothing else.
- **The prompts:** after the first (the build prompt, or `mde go <goal>` for a Method run), only "continue" or an
  approval; anything else is a correction, and counted.
- **Done:** all four capabilities, the application started with one command, its tests passing. A run stopped
  before that is reported as stopped, with what it built; it isn't averaged in.
- **The folders:** `samples/hr-<fw>-<method>`, for example `hr-rich-none` (hr-runtime2 becomes it).

### What is measured, and how quality is held equal

- **Cost** by `mde cost` (dollars, model calls, prompts, minutes), kept in each run's `evidence/cost/`.
- **Lines written,** by the AI, by kind (design, backend, frontend, tests).
- **Quality, the same way for every cell,** so a cheap run that skipped work doesn't look better:
  - **The acceptance scenarios** in the requirements (`specs/requirements/scenarios/hr-acceptance.feature`), walked
    in the browser per role by a reviewing agent with a fixed rubric (passed, failed, missing), after the build.
  - **Authorization:** each role allowed and refused as the requirements say, through the API.
  - **A defect count** from that review.

  The Method's own audit is not the measure: the cells with no Method have none.

### Which runs, in order

| # | Cell | Run | Why first |
|---|---|---|---|
| 1 | rich fw, no method | hr-runtime2, as set up | completes the framework axis with no Method: none vs thin vs rich |
| 2 | no fw, no method | a new hr-dot-net2 run, measured by `mde cost` | the framework axis' baseline, measured the same way |
| 3 | rich fw, rich method | `mde init --stack mde-runtime`, then `mde go` | the Method's full cost on the framework that makes building cheapest |
| 4 | rich fw, thin method | the same, in Prototype's rigor | the Method axis on that framework: none vs thin vs rich |
| 5 | no fw, rich method | hr-dot-net3 again, with the shorter requirements, to the end | the Method's cost on full code |
| 6–9 | the rest | as the first five show worth it | – |

**One run per cell varies by up to about 2×.** Where two cells differ by less than that, both are run a second time
before anything is concluded.

**The cost:** the grid's first five runs, at the figures so far, about $300 to $500 (most of it runs 3 and 5).

### What must change first

1. **The Method can't run Guided on the runtime yet.** The `mde-runtime` stack puts only the Prototype Targets in scope
   (business requirements, UI design, prototype). Runs 3 and 5 need it to describe the runtime as it is now: the
   starter, the App Runner, `@omnibuilder/pages`, `/meta`, the builder's guide (mde
   `specs/architecture/agent-sequence-flow.md`, gap 1). They also need a Guided path on it: which Targets apply when
   the framework writes the pages and the API.
2. **The thin Method needs its definition in the Method:** a Strategy, or Prototype's rigor named for the Goal, so
   run 4's prompt is the Method's, not ours.
3. **The review rubric** for the acceptance scenarios, fixed before the first run.
