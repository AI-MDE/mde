# How agents get their instructions

How an AI agent (Claude Code, Codex, or any other) working on an MDE application learns what to do, from the Method
as it is at **Method 0.7.3, tools 0.4.75** (2026-12-09). It describes what exists; it changes nothing.

## The Method at the highest level

**Goal → Strategy → the agent's freedom → verification**, in the user's words (2026-12-09): "define Goal ->
Strategy -> give agent freedom, verify at end of achieving goal or at every stage".

| | What it is | Who decides | Where (this branch, Method 0.7.3) |
|---|---|---|---|
| **1. Goal** | The result the user wants, and its scope (the whole application, or some capabilities) | The user, in their words; the agent may recommend, never impose, and says when the Goal looks achieved | `work/goal.md` |
| **2. Strategy** | How the work is approached for this Goal: which kinds of output it's held to (Targets) and how strictly the whole is checked | Follows from the Goal: **Prototype** to show the application, **Guided** to build it; the agent asks when the Goal doesn't say | `strategy/prototype.md`, `strategy/guided.md`; recorded in the Goal and Current Work |
| **3. The agent's freedom** | Within the Strategy, the agent is the builder: it chooses how to meet each Target, takes the Method's default for an open question (recorded) and goes on, and stops only for what no default can decide (money, outside the project, irreversible, against the Goal) | The agent, inside a few guardrails that never relax: the user confirms the architecture; nothing passes by its shape; no weakened check; nothing released unverified | the Strategy's "What never relaxes"; Targets say what good looks like, not how; `mde go` is the user's standing approval to keep going |
| **4. Verification** | **Each piece,** always: the agent runs `mde verify --current` on its own work, fixes, runs it again. **The whole,** when the Strategy says: | The tools prove (`mde verify`); a second agent judges (`mde audit`); the user decides | the Strategy's `verification` setting |
| | – `optional` (Prototype): the whole is checked only if the user asks | | |
| | – `staged` (Guided): the whole verified at every stage (requirements, each capability), audited after the requirements and the first capability, and once more when the Goal is claimed | | |

### The two Strategies compared

| | **Prototype** | **Guided** |
|---|---|---|
| **For a Goal that** | shows the application before it is built: discover, demonstrate, refine | builds the application |
| **Its steps** | 1. use cases and the data model, as diagrams; 2. the data, with navigation (sample data to browse); 3. the site navigation (the page set); 4. *optional:* web pages the AI generates | Requirements → Architecture → Capabilities (a skeleton, then each capability designed, built and tested together) → Docs; Release when asked |
| **Where it runs** | the MDE runtime, in the Workbench, against JSON data: no backend code, no SQL, no database. A full stack only when the user says so for this prototype | the stack the user confirms in the architecture |
| **The architecture** | none on the runtime (the `mde-runtime` stack); a stack already recorded is the build's, not the prototype's | proposed for this application; **the user confirms it** before anything is built on it |
| **Targets** (front matter `targets`) | named: business requirements, UI design, Prototype. No other is required | `architecture`: every Target the architecture lists whose conditions hold (designs, dev setup, run app, API, persistence, server, integration, web UI, testing, evidence, documentation) |
| **Requirements and UI design** | **not lighter:** the same Targets as Guided, so what the user approves is what the build starts from | the same Targets |
| **The rest of the design** | none (the runtime stands in); Authorization from the use cases | the application, API and persistence designs, per capability |
| **Tests** | none required; informal checks welcome | the testing baseline: an operation, a page or a rule is done when its tests pass |
| **Each piece of work** | verified once written: `mde verify --current`, fixed, run again (as in every Strategy) | the same |
| **The whole** (front matter `verification`) | `optional`: no Evidence Package, coverage or release gate unless the user asks | `staged`: `mde verify` after the requirements and after each capability; when the Goal is claimed; before a release |
| **Audit by a second agent** | none required | the requirements; the architecture and the first capability (its patterns are copied); every Target not audited since its change when the Goal is claimed; focused re-audits of fixed Findings |
| **What never relaxes** | never label the prototype or an unrun check as verified | the user confirms the architecture; nothing met by its shape; never weaken a check; nothing released unverified or unseen; the testing baseline |
| **Working with the user** | "show high, write complete"; infer, propose, visualize, let the user correct; a default recorded as a Question rather than stopping | a default recorded as a Question; stop only for what no default can decide (money, outside the project, irreversible, against the Goal) |
| **Moving to the next step** | the user's decision | the user's decision (`mde proceed`), or `mde go` as standing approval; recorded in Status under Approved |
| **Hand-off** | feedback and each go in Current Work | Status at the end of each step and capability; under `mde go`, each runs in a fresh context from it |
| **Findings** | – | what verification, the audit or the user found and the work couldn't fix; open until fixed and verified, or accepted |
| **Done when** | the user judges the demonstration meets the Goal | the Goal claimed, its Targets verified and audited; the user decides |
| **What comes next** | Guided, starting from the prototype's Specs and pages; the transition assessment covers the rest; nothing the prototype showed counts as verified | a release (`mde release`), or the next Goal |

**Against your framing:**

- **The two verification moments exist,** but not as you put them. Every stage is Guided's `staged`. **At the end only**
  (build freely, verify the whole once when the Goal is claimed) isn't offered: `staged` adds the end to the stages,
  and `optional` doesn't require it. A third setting, `verification: end`, would give it.
- **The freedom is narrower in Guided than the outline suggests:** its steps are fixed (requirements, architecture,
  capabilities, docs), and moving from one to the next is the user's approval (`mde proceed`) unless `mde go` is
  given. In Prototype too, each step waits for the user.

## In one picture

```mermaid
flowchart TD
  A[1. AGENTS.md / CLAUDE.md<br/>a pointer, no logic] --> B[2. bootstrap.md, project root<br/>a pointer, no logic]
  B --> C[3. mde.json<br/>locations only, no logic]
  C --> D[4. method/bootstrap.md<br/>where the logic begins]
  D --> E[work/: Goal, Targets, Current Work, Status]
  E --> F[the selected Strategy<br/>method/strategy/prototype.md or guided.md]
  F --> G[the step's page<br/>method/strategy/stages/*.md]
  G --> H[the Targets in scope<br/>method/targets/**: compiled from features/]
  H --> I[the Meta-model concept<br/>method/metamodel/**: the shape of each Spec]
  D -.-> K[a command the user types<br/>method/commands/*.md]
  H --> V[mde verify: the Checks<br/>targets/verification/]
  H --> W[mde audit, a second agent<br/>targets/audit/]
```

Every application carries **its own copy of the Method** (`method/`, copied by `mde init`, updated by `mde update`).
An agent never reads the Method from the MDE installation, only the project's copy, so the instructions are
versioned with the application.

## 1. Steps 1–3: pointers and a locator, no logic

The first three things an agent reads hold **no rules and no decisions**. They exist only so that any agent, whatever
file it looks for first, ends up at the Method's bootstrap.

| # | File | What it is | Content |
|---|---|---|---|
| 1 | `AGENTS.md`, `CLAUDE.md` (project root) | **A pointer**, in the file name each agent looks for (Claude Code reads `CLAUDE.md`; Codex and most others `AGENTS.md`) | "Read `bootstrap.md` first", the list of commands, and a reminder to verify one's own work. The reminder repeats the bootstrap's rule; it adds none. |
| 2 | `bootstrap.md` (project root) | **A pointer** | "Read `mde.json`, then follow the `bootstrap.md` in the Method it names." |
| 3 | `mde.json` (project root) | **A locator** | Where the five areas are: `specs`, `app`, `work`, `evidence`, `method` (each defaulting to `./<name>`). The bootstrap forbids putting knowledge in it: no architecture, stack, Features, Strategy, settings or navigation. |

All three are written by `mde init` (tools `src/cli/app-scaffold.mjs`). A `CLAUDE.md` the folder already has is
kept, with the pointer appended. Earlier versions also wrote Claude Code slash commands (`.claude/commands/*.md`);
they are retired, since the commands are plain text in every agent, and `mde update-app` removes the old files.

**From the Workbench,** AI Assist (`tools/src/workbench/src/ai.js`) skips the files and gives the same pointer in its
system prompt. The builder's mode says "read the project's AGENTS.md and the Method's bootstrap, and follow the
selected Strategy and the Meta-model's definitions for every Spec you write". The user's mode is an in-app assistant
for someone using the application's records, and doesn't send the agent to the Method.

**Where the logic begins:** step 4, `method/bootstrap.md`, in the project's own copy of the Method.

## 2. Step 4: `method/bootstrap.md`, where the logic is

The bootstrap is 63 lines, and it is the only file every session reads in full. It does four jobs:

- **orients** the agent: where things are, what state the work is in;
- **decides** what to do next, by a few branches;
- **limits** what the agent reads, to keep its context small;
- **states the rules** that hold in every Strategy.

### 2.1 A session, in sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant A as Agent
  participant M as method/
  participant W as work/
  participant S as specs/ and app/
  participant T as mde tools
  U->>A: a request, or a command (mde proceed …)
  A->>M: bootstrap.md
  A->>W: mde.json, then goal.md, targets.json, current/README.md, status.md
  alt no mde.json
    A-->>U: a new or unmigrated project: establish the MDE context first
  else no Goal
    A->>W: record the Goal in the user's words (via mde proceed)
  end
  A->>M: the selected Strategy (strategy/prototype.md or guided.md)
  A->>M: the step's page, the Targets that apply, the Meta-model concept
  A->>S: only the Specs and App the request touches, top down
  A->>S: the work: knowledge in Specs, realization in App
  A->>W: targets.json (started)
  A->>T: mde verify --current
  T-->>A: the Checks: passed, or what failed
  A->>S: fix, then verify once more
  A->>W: targets.json (completed), Status, Questions, Findings
  A-->>U: what was done, what passed, what is open
```

### 2.2 Its steps, and the decisions in each

| Bootstrap step | The agent decides | By | Writes |
|---|---|---|---|
| **1. The manifest** | Is this an MDE project? | `mde.json` present: go on. Absent: new or unmigrated; help establish it before any other work. | (with the user) `mde.json` |
| **2. The Method** | Which Method, which concepts? | The `method` path in `mde.json`, and that Method's Meta-model, to read every Spec. Never the installed Method. | – |
| **3. The state of the work** | What is the Goal, its Strategy, its Targets, and where does the work stand? | `work/goal.md`, `work/targets.json`, `work/current/README.md`, `status.md` (rules below) | `targets.json`: `started`, `completed` |
| **4. The Strategy** | How to approach this request? | The Strategy Current Work links, and the stage page for the step in hand. Read only the Specs and App the request needs. | – |
| **5. Work, then verify it** | Is the piece done? | It is done when `mde verify --current` passes: run it, fix, run once more; a failure left after one fix is a Finding. | Specs or App; Status; Findings |
| **6. The owning area** | Where does each result go? | Knowledge to Specs, realization to App, execution context to Work, Evidence only when the Strategy calls for it (and only `mde verify` writes it). | the owning area |
| **7. The Goal again** | Has the Goal changed? | When it has, select and record the Strategy for the new Goal. | `goal.md`, Current Work |

### 2.3 The rules behind step 3: Goal, Strategy, Targets

Step 3 carries most of the logic. It works through four records, each with one job:

| Record | Decides | The agent's rule |
|---|---|---|
| **Goal** (`work/goal.md`) | the result, and its **scope** (the whole application, or some capabilities) | The user's words. The user owns it; the agent may recommend, never impose. When it looks achieved, the agent says so and what shows it; the user decides. |
| **Strategy** (the Goal's `strategy`, linked from Current Work) | how the work is approached, which Targets apply, how rigorously they're verified | From the Goal: Prototype to show the application, Guided to build it. When the Goal doesn't say, ask, then record it in all three places alike. |
| **Targets** (`work/targets.json`) | the kinds of output this Goal is held to, and how far each has come | `{}` until the architecture is settled. Then proposed from the Strategy's logic (below) and recorded once the user agrees. |
| **Status, Questions, Findings** (`work/current/`) | the hand-off: where the work is, what's open | Written at the end of each piece of work, so the next session, or another agent, continues without the conversation. |

**Which Targets.** Each Strategy says it in its front matter:

- `targets: architecture` (Guided): every Target the architecture lists (from the stack, in
  `specs/architecture/overview.md`) whose conditions hold for this application (a user interface, a database, an
  integration, a deployment).
- A list (Prototype: `[business-requirements, ui-design, prototype]`): those, named.
- `verification`: `optional` (Prototype: the Evidence informs, never gates) or `staged` (Guided: the whole verified
  and audited at the stage's gates and before a release). It never decides whether the agent checks its own work:
  that holds in every Strategy.

**When the Targets are proposed again:** whenever the Strategy or the architecture changes (its stack, or the
Targets in the architecture overview). A Target added gets `{ "*": {} }`; one dropped gets `leftOut` with the reason.
Earlier records stay, as history.

**A Target's records,** per scope (`*`, or a capability's name):

| Field | Written by | When |
|---|---|---|
| `started` | the agent | it begins that work |
| `completed` | the agent | the work is done and `mde verify --current` passes for it; never to get a grade |
| `verified` | `mde verify` | a run after completion in which all its evidence passed |
| `audited` | the auditing agent (`mde audit`) | a second agent judged it |
| `leftOut` | the agent, as agreed with the user | the Goal doesn't take this Target, and why |

What they decide: a **completed** Target is graded (a failure after completion is a regression); **in progress** is
measured and shown, never graded; **later** (nothing started) is shown as later; **left out** is shown as left out. A
completed record whose verification or audit is older than its completion is *stale*, until they run again.

**Changing the Strategy** (the user says so in plain words; there is no command). The agent:

1. **records it** in the Goal's front matter, its Strategy section and Current Work's link, and in Status, with the
   date and why;
2. **proposes the Targets anew**, recording them once the user agrees;
3. **brings the work up to the new rigor:**
   - stricter (Prototype to Guided): assess the work against the new Targets; switching approves nothing;
   - looser (Guided to Prototype): nothing is redone, and a Target dropped is `leftOut`;
4. **says what changed:** the Targets added and dropped, the checks now due, the steps ahead.

A change of Strategy never changes the Goal's scope or its Specs on its own.

### 2.4 What it lets the agent read

The Method is mostly **source for its tools**; the agent reads what is **compiled** from it:

| When | Read | Not |
|---|---|---|
| Every session | the bootstrap; Goal, Targets, Current Work, Status; the Strategy | – |
| Working in a step | its page in `strategy/stages/` | – |
| Producing a kind of output | the Target whose *Applies when* matches (decided from `targets/catalogue.json`, without opening the Targets); before writing a Spec, its concept in `metamodel/` | `features/`: compiled into the Targets already |
| Choosing optional Features | `optional-features/catalog.json`; a Feature's own file once a Spec applies it | an optional Feature no Spec applies |
| A Markdown DSL block | `markdown-dsl.md` | – |
| Verifying, auditing | `targets/verification/`, and for the second agent `commands/audit.md` and `targets/audit/` | – |
| The architecture or the stack | `architecture/overview.md`, `stacks/` | – |
| A command the user names | its page in `commands/` | `CHANGELOG.md` (only during `mde update`, only the entries between versions) |

**How Specs are read:** top down, a level at a time. A capability's overview first (it links rather than contains),
then only the workflows, use cases and entities the work touches; an entity's design only for design, persistence
or build work. Prefer the source Specs over generated artifacts (rendered diagrams, `authorization.json`), and change
the source, never the output. Read Evidence logs for verification, diagnosis, review and release, and only the
relevant ones.

### 2.5 The rules that hold in every Strategy

The bootstrap's own guardrails, which no Strategy relaxes:

- **Verify your own work:** run `mde verify --current`, never ask the user to run a check the agent can run.
- **Only `mde verify` writes the Evidence Package;** a package it didn't write is refused.
- **Nothing passes by its shape:** a placeholder, a stub, an empty handler, a canned result, or a diagram of what
  doesn't exist passes no check; the audit reports it as fake.
- **Never present an unrun or missing check as passed.**

### 2.6 Who decides what (its "Authority and boundaries")

| Source | Gives | Does not |
|---|---|---|
| **The user** | the Goal, the Strategy, approvals (proceeding), waivers | – |
| **Strategy** | how the work is approached | impose a universal workflow |
| **Commands** | the user's intent | add rules |
| **Meta-model** | the meaning and structure of each Spec | add workflow |
| **Architecture** (in Specs) | what is built | decide how the work is approached |
| **Skills and tools** | capabilities | replace the Strategy |
| **Framework defaults** | starting points | outlive a decision: once resolved into its area, the area's knowledge is used |

**The order of precedence,** in short: the user, then the Strategy (with the bootstrap's guardrails), then the Targets
and the Meta-model for each output, then the architecture for the technology.

## 3. The layers under it

| Layer | Where | Gives the agent |
|---|---|---|
| **Strategy** | `strategy/prototype.md`, `strategy/guided.md` | How to approach the work: its steps, what never relaxes (the user confirms the architecture; nothing met by its shape; no weakened Check; nothing released unverified), when to verify and audit. Prototype: requirements and UI design to full Targets, run on the MDE runtime. Guided: requirements, architecture, then each capability designed, built and tested together, then docs. |
| **Stages** | `strategy/stages/*.md` (requirements, architecture, capabilities, docs, release) | What one step produces and which Targets it uses. |
| **Targets** | `targets/**` (requirements, design, app, verification, audit), `targets/catalogue.json` | What good looks like for one kind of output, and how it's checked. |
| **Meta-model** | `metamodel/**`, `metamodel/index.md` | Each concept's shape: what an entity, a use case or a business rule is, where it lives, its structure. Shape only, never judgment. |
| **Stacks and architecture** | `stacks/*.yaml`, `architecture/overview.md` | The technology: which Targets a stack puts in scope, which optional Features it realizes, where things live. |
| **Commands** | `commands/*.md` | What a word the user types means (§4). |

**Targets are compiled, not written.** `scripts/compile-targets.mjs` builds each Target from an authored skeleton
(id, *applies when*, purpose, outputs) and the **Features** whose `impacts` name it:

- each Feature's *Impact on <target>* goes into the Target, tagged `[feature: <id>]`;
- its *Verify* goes to `targets/verification/<target>.md`, the Checks `mde verify` proves;
- its *Audit* goes to `targets/audit/<target>.md`, for the second agent.

So a rule is written once, in a Feature, and reaches the agent wherever it applies. Optional Features are compiled
into `optional-features/` the same way (`compile-optional-features.mjs`).

## 4. Commands: what the user says

The user types a command as text; the agent reads its page and acts. Only two also run a tool.

| Command | The agent |
|---|---|
| `mde proceed [what]` | Reads the state of the work and does the first that applies: records the Goal; files answered Questions into the Specs; continues the step; or, a step done, records the user's approval in Status and starts the next. Only the user proceeds. |
| `mde go [goal]` | Proceeds step after step until the Goal or a block, each step and capability in **a fresh context** (a sub-agent when it can), handing off through Status. Questions get the default and are recorded; it stops only for a decision no default can make. |
| `mde verify` | Runs the tool `mde verify`, which proves the Checks; fix and run again. |
| `mde audit` | For **a second agent** (a sub-agent or a new session, never the one that built it): judges what no script can, from `targets/audit/`. |
| `mde review` | The user's review: their decisions. |
| `mde release` | Release, only verified work the user has seen. |
| `mde update` | Runs `mde update-app` (the Method's files to the installed version), merges what the application changed, reads only the changelog entries between the versions, brings Specs and App in line, and records the reconciled version in Status. |

## 5. How instructions are enforced, not only read

- **`mde verify`** proves the Checks compiled into `targets/verification/` by script and test run, and writes the
  Evidence Package; the agent may not write it.
- **`mde audit`,** by a second agent, judges the rest, so the builder never grades its own work.
- **`work/targets.json`** records each Target's progress; only completed Targets are graded.
- **Status, Questions, Findings** (`work/current/`) are the hand-off between sessions and agents: what was done,
  what passed, what's open.

## 6. Keeping instructions current

The application's Method is a copy, so it changes only through `mde update`. Its `CHANGELOG.md` entries are
written for agents: each says what changed and, often, what an application must now do. Status records the version
an application is reconciled to, so the next update starts there.

## Gaps found while writing this (2026-12-09)

**Gaps 1 and 2 fixed in Method 0.7.4** (2026-12-10): the `mde-runtime` stack describes the runtime as it is, points to its
guide, and puts the new `mdex` Target in scope, whose Framework first Feature states the rule. Gap 3 stays open.

1. **The `mde-runtime` stack is out of date for the runtime as it is now** (runtime 0.20, pages 0.17). It still
   says:
   - `mde runtime` on port 3092, with "optional pages in React, step 4 only".

   It doesn't mention:
   - `@omnibuilder/pages` (the framework's pages by convention, the designer, extensions);
   - the App Runner (`mdex-app start`) and the starter (`mde init --stack mde-runtime`);
   - `/meta`;
   - the runtime's guide for builders (`mdex/docs/building-an-application.md`).

   An agent building on the runtime today is told to write pages the framework already draws. The guide says what
   not to write; the Method doesn't lead the agent to it.
2. **Nothing in the Method names the framework-first rule** ("write only the design, Entity Classes, seed and
   tests") where an agent would read it: the Prototype Target and the capabilities stage are the places.
3. **AGENTS.md and CLAUDE.md are written once,** at `mde init`. `mde update-app` removes the retired slash-command
   files, but doesn't touch these two, so a change to their wording doesn't reach existing applications.

Each is a Method change (a version and its changelog entry), for the user to decide.
