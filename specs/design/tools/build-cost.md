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
- the pages, drawn by `@ai-mde/pages`;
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
