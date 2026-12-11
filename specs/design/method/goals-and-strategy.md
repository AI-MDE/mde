# Goals and Strategy: one Goal per result, one Strategy with dials

**Step 1 built 2026-12-10 (Method 0.7.12, tools 0.4.82):** the Goal's `result` (requirements, **design**,
prototype, build) gives its Targets (`method/targets/results.json`) and where the work stops; `mde init` starts with a
Requirements Goal. Question 1 is answered: yes, a **Design** result, with no code. The dials and presets (§2) are not
built yet; the Strategies stay as they are, deciding rigor and suggesting steps.

**Proposed 2026-12-09**, for review before the Method changes (the user: "we are mixing goals a bit,
requirement+prototype, should separate them"; and earlier "why not merge them and let user choose", "define Goal ->
Strategy -> give agent freedom, verify at end of achieving goal or at every stage"). Against Method 0.7.3.

## The problem

**The Goal and the Strategy each decide part of the same thing.** Today the Strategy picks the Targets (Prototype's
fixed three; Guided's "the architecture's"), its steps, and its rigor, all at once. The Goal says what's wanted, but
not which outputs it's held to. So:

- **A requirements Goal can't be had on its own.** `mde init` writes "Define and validate the … requirements" and
  selects Prototype, whose Targets are business requirements, UI design and Prototype. With `work/targets.json`
  empty, the tools derive all three from the Strategy.
- **The first benchmark showed the cost** (`benchmarks/req/evidence/cost/cost.md`). At the requirements stage,
  `mde verify --current` checked the app's build, and the agent added build scripts and ran `npm install`: 7 calls,
  about 20% of the run's input, and a correction.
- **The two Strategies are mostly one,** with different settings (mde `specs/architecture/agent-sequence-flow.md`,
  "The two Strategies compared"). Their shared rules (requirements and UI design to full Targets, each piece
  verified as written, the guardrails, defaults as Questions) are the same, and what differs is a handful of dials.
- **"Verify only at the end" can't be expressed,** and neither can a requirements-only or design-only Goal.

## The design

### 1. The Goal decides **what**: one Goal per result

A Goal names its **result**, and the result gives its Targets:

| Result | Targets | Starts from | Done when |
|---|---|---|---|
| **Requirements** | business requirements | a brief, or inputs | the requirements are complete and verified; the user approves them |
| **Design** (added 2026-12-10) | business requirements (kept), architecture, the architecture's design Targets | approved requirements | the architecture confirmed and every capability designed and verified, no code; the user approves the design |
| **Prototype** | UI design, Prototype | approved requirements | the user judges the demonstration |
| **Build** | the architecture's (from the stack, those whose conditions hold) | approved requirements (and a prototype's specs and pages, when there is one) | the Goal claimed, its Targets verified (and audited, as the Strategy says); the user decides |

- **In the Goal's front matter:** `result: requirements | prototype | build`, and its `scope` (the whole
  application, or some capabilities) as today.
- **`work/targets.json` is derived from the Goal's result,** not the Strategy, when it's empty. A Requirements Goal
  never checks a build.
- **Goals follow one another:** the next Goal starts from the last one's approved output. A user may still name a
  wider Goal ("requirements and a prototype"); it is then two Goals in sequence, recorded so.

### 2. The Strategy decides **how strictly**: one Strategy, with dials

The two Strategies become one, **the Strategy**: the rules every Goal follows (below), and a few dials the user
sets. Prototype and Guided become **presets**: a name for a set of dial values, chosen in one word.

| Dial | Values | Default |
|---|---|---|
| **Verify the whole** | `never` (only each piece, as written) · `end` (once, when the Goal is claimed) · `stages` (after each step or capability, and at the end) | `stages` |
| **Audit** (a second agent) | `none` · `key` (the requirements, the first capability, the end) · `all` (every stage) | `key` for Build, `none` otherwise |
| **Tests** | `none` · `baseline` (an operation, page or rule is done when its tests pass) | `baseline` for Build |
| **Moving on** | `each step` (the user approves, `mde proceed`) · `standing` (`mde go`: on to the Goal) | `each step` |
| **Where it runs** | the MDE runtime · the architecture's stack | the runtime for Requirements and Prototype; the stack for Build |

| Preset | Verify the whole | Audit | Tests | Runs on |
|---|---|---|---|---|
| **Prototype** (today's) | `never` | `none` | `none` | the runtime |
| **Build** (today's Guided) | `stages` | `key` | `baseline` | the stack |
| **Lean build** (new: the agent free, checked once) | `end` | `key` | `baseline` | the stack |

**The default is `stages`, not `end`, from the evidence** (`work/current/fable-evaluation.md`, myth 9;
`hr-dot-net-comparison.md`): verifying only at the end didn't reduce verify runs (hr-dot-net4 still ran 12) and
found missing pages and authorization late, with 46 audit Findings at once. A scoped verify per stage is cheap; the
audits are the cost (each $1.50–$19; 17 of them were 40% of hr-dot-net's ~$434). So `end` is offered for a small
Goal or a throwaway, and the dial that matters most is the audit's.

### 3. What never becomes a dial

The guardrails stay fixed, whatever the preset:

- each piece of work is verified once written (`mde verify --current`), by the agent, never the user;
- nothing passes by its shape; never present an unrun check as passed; never weaken a check;
- only `mde verify` writes the Evidence;
- the user confirms the architecture before anything is built on it;
- nothing is released unverified or unseen;
- a decision no default can make (money, outside the project, irreversible, against the Goal) waits for the user.

### 4. The agent's freedom

Within the Goal's Targets and the guardrails, the agent chooses its path. The steps a result suggests (Prototype's
diagrams → data → navigation → pages; Build's skeleton → capabilities → docs) become **the suggested path**, not a
sequence the Strategy imposes. The dials, not the steps, decide where it stops for the user and when the whole is
checked.

## What changes

| Where | Change |
|---|---|
| `method/strategy/` | one `strategy.md` (the rules and the dials) and `presets/` (prototype, build, lean build); the stage pages stay, as the suggested paths |
| `metamodel/work/progress/goal.md`, `strategy.md` | the Goal's `result`; the Strategy's dials, recorded in the Goal's front matter (`preset`, and any dial set apart from it) |
| `metamodel/work/progress/targets.md`; the tools | Targets derived from the Goal's result |
| `mde verify` | reads the dials: when the whole is verified; what `--current` checks follows the Goal |
| `commands/proceed.md`, `go.md` | moving on follows the dial; `mde go` sets it to `standing` |
| `mde init` | its first Goal a **Requirements** Goal, with its Targets; the preset chosen applies to the Goals after it |
| `mde update` | converts an application's `strategy: prototype | guided` to the preset of the same name, and its Goal to a result |
| `bootstrap.md` | reads the Goal's result and the dials, not "the selected Strategy" |
| `stacks/mde-runtime.yaml` | brought up to date (the starter, the App Runner, `@omnibuilder/pages`, `/meta`, the builder's guide), and a Build result on it |

## Open questions

1. **A design result** between Requirements and Build (the application, API and persistence designs, approved
   before code)? It fits the same shape; is it wanted?
2. **The Lean build preset:** keep it, or leave `end` as a dial only?
3. **One Goal or two** when the user asks for "a prototype" from a brief: a Requirements Goal then a Prototype Goal,
   proposed by the agent, or one Goal with two results?
4. **The name:** "the Strategy" with presets, or retire "Strategy" for "how" (the dials) beside the Goal's "what"?

## The order, once agreed

1. The Goal's result, and Targets derived from it (it fixes the benchmark's problem on its own).
2. `mde init`'s Requirements Goal.
3. The dials and presets; `mde verify` and the commands reading them.
4. `mde update`'s conversion; the bootstrap and the stage pages.
5. The `mde-runtime` stack.

Each a Method version, with its changelog entry and tests.
