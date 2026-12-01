# hr-dot-net, hr-dot-net2, hr-dot-net3 and hr-dot-net4

Four builds of the same HR application. The requirements were not quite the same: see [Corrections](#corrections-2026-11-16).

- **hr-dot-net:** built through the MDE Method (0.3.x).
- **hr-dot-net2:** built from plain prompts, with no Method.
- **hr-dot-net3:** built through the revised Method 0.4.3 (branch `method-lean`) and stopped after its first capability. See [hr-dot-net3](#hr-dot-net3-method-043-stopped).
- **hr-dot-net4:** a "Direct build" from step prompts, in Codex with GPT-5.6-Luna. See [hr-dot-net4](#hr-dot-net4-direct-build-in-codex).

Compiled by Claude Opus 5.5 on 2026-11-13 to 2026-11-16 from the session transcripts, the code, and the Evidence Packages, and corrected after the [independent evaluation](fable-evaluation.md) by Claude Fable 5.2. No test suite was re-run for this comparison, so "tests pass" is taken from each build's own records.

## Corrections (2026-11-16)

The independent evaluation recomputed the figures from the transcripts. The token counts here were right; these were not:

| Claim before | Corrected | Why |
|---|---|---|
| hr-dot-net cost ~$261, 14× hr-dot-net2 | **~$434, about 24×** | $261 was the main session only. Its 17 audit runs added ~$172, 40% of the total |
| hr-dot-net3 cost ~$56, about 3× hr-dot-net2 | **~$88, about 5×** | My per-agent split used approximate rates; at the rates that reproduce the other two figures it is $88 |
| "The same requirements" | **Three different sets:** 7,502 words (hr-dot-net2), 9,648 (hr-dot-net), 14,148 (hr-dot-net3 and hr-dot-net4) | hr-dot-net3's requirements agent grew the scope by 47% while fixing Findings; hr-dot-net4 inherited it |
| hr-dot-net2 is the "no Method" baseline | It had no Method instructions, but its input was MDE-format requirements, including an acceptance feature file | Part of its quality is owed to that |
| Only hr-dot-net2 has a real race test | hr-dot-net has five "twice at once" race scenarios | `hr-dot-net/tests/scenarios/support/steps.mjs`, lines 107 and 144 |
| 32 full `mde verify` runs; 144 verify, check or evidence steps | 26 full runs; 55 commands | Recounted in the main transcript |
| "15 audits" | 17 audit runs | The subagent transcripts |

The costs use these rates per million tokens: output $25, cache read $0.50, 5-minute cache write $6.25, 1-hour cache write $10. They reproduce the original $261.23 and $17.74 exactly, but they are inferred, not checked against a price list.

It brings together and links to three reviews:

- [Method modernization review](method-modernization-review.md): cost and its causes
- [Architecture review](architecture-review.md): the two architectures
- [Testing, documentation and diagrams review](testing-docs-review.md): tests, coverage, docs

## Setup

| | hr-dot-net | hr-dot-net2 |
|---|---|---|
| Model | Claude Opus 5.5, medium effort | Claude Opus 5.5, medium effort |
| Client | Claude Code CLI 2.1.304, permissions bypassed | the same |
| Date | 2026-10-28 to 10-29 | 2026-10-28 |
| How | The Method (Method 0.3.x, tools 0.3.230): Controlled Strategy, then `mde go` | Three prompts, no Method |
| Prompts | 9: `mde update`, "go ahead", "keep case-work simple for now", `mde proceed`, `mde update`, `mde go` ×2, "continue" ×2 | 3: "using requirements folder as business requirements, generate a .net10 multi-layered application and postgres db", "can you generate UI as well using asp.net", "continue" |
| Architecture | Told by the Method: the `mdex-application` architecture and the .NET stack | Chosen by the model |
| Subagents | Yes: 17 audit runs by a second agent | None |

hr-dot-net2 asked for the UI only in its second prompt, and asked for ASP.NET. That is why it has Razor Pages and not a React frontend.

## Build performance

Figures from the session transcripts. Each assistant message is counted once. hr-dot-net includes its subagents.

| | hr-dot-net | hr-dot-net2 | Ratio |
|---|---|---|---|
| Model steps | ~900 main + 1,493 in subagents (2,386 total) | 73 | ~33× |
| Output tokens | 1.98 M | 0.21 M | ~9.5× |
| Cache writes | 9.3 M | 0.57 M | ~16× |
| Cache reads | 618.6 M | 13.6 M | ~45× |
| Cost, including its audit agents (corrected) | ~$434 | ~$18 | ~24× |
| Active time (gaps over 5 min capped, over 30 min dropped) | ~8 h | ~1.1 h | ~7× |

Where hr-dot-net's cost went:

- 55 commands ran verify, check or evidence, 26 of them a full `mde verify`.
- 532 shell commands read or searched code or Specs, many a fragment at a time.
- 17 audit runs took about 40% of the cost (~$172).
- One context grew to 965K tokens.

The cache reads (45×) show the cost: long contexts re-read on every step.

## Application performance

Neither build measured runtime performance. Neither has load tests, benchmarks or response-time checks, and the requirements ask for none. On design alone:

- **hr-dot-net:** every write goes through the generic `RecordService<T>` pipeline with untyped `JsonObject` bodies. That adds overhead per request, but nothing measured.
- **hr-dot-net2:** typed EF Core entities. PostgreSQL enforces invariants with check constraints, a partial unique index and triggers, and `SELECT … FOR UPDATE` serializes concurrent confirmations. That is cheaper per request and safe under concurrency.

If performance matters, the Method has to ask for it, as it does for coverage: a stated target per operation and a measured result in the Evidence.

## Architecture and code

| | hr-dot-net | hr-dot-net2 |
|---|---|---|
| Size | ~7,000 lines of hand-written source | ~7,000 lines |
| Shape | Capability slices over a generic pipeline (`RecordService<T>`, `Repository<T>`). The model is generated from the design JSON (`generate-model.mjs` writes 1,130 lines of `*.g.cs`). `// MDE:` markers everywhere | Clean Architecture: Domain, Application, Infrastructure, Api and Web |
| Business rules | Lambdas passed into the pipeline | On the entities, with the same invariants also enforced in the database |
| Bodies | `JsonObject` | Typed DTOs |
| Errors | `error.rule` body | ProblemDetails |
| Concurrency | Optimistic-concurrency Feature | PostgreSQL `xmin`, plus `FOR UPDATE` for confirmations |
| Frontend | React | Razor Pages |
| MDE contract (base path, start contract, `.env`, auth modes, runtime scripts) | Met | Missing: the Workbench can't start, proxy, log in to or test it |

**Verdict:** hr-dot-net2 is the better architecture by the measures an architect uses: it is idiomatic, its rules live in the domain, and its invariants are defended in depth. Only hr-dot-net works with the Workbench.

## Tests and coverage

| | hr-dot-net | hr-dot-net2 |
|---|---|---|
| Tests | 131 Gherkin scenarios + 18 xUnit | 64 test methods: 48 domain unit, 7 API acceptance, 9 UI workflow |
| Lines of test code | ~2,400 | ~1,200 |
| Use cases end to end | 6/6 through the API and in a browser | 6/6 through the API; 6/6 through the UI |
| Operations | 17/17 through the API; 17/17 through a page | 16/17 through the API |
| Business rules | 10/10 held and refused, through the API | 10/10 in domain unit tests at their boundaries; about 9/10 refused through the API |
| Concurrency | Stale version (409), and five race scenarios run with `Promise.all` | Stale version, repeated decision, and a real race test |
| Through a real browser | 27 Playwright scenarios: 19/19 pages, a screenshot after every step | None. AngleSharp posts the forms, with no browser and no screenshots |
| Stored data checked | 7/7 entities read back from the database | Through the API and the domain only |
| Code coverage | Measured: backend 86%, frontend 94% | Not measured |
| Second agent's audit | Testing: 9 genuine, 1 fake | Not audited |

**Verdict:** both cover the requirements about equally. hr-dot-net2's tests are sharper on rule boundaries, in half the code; both test races. hr-dot-net has what proves the app to someone else: a real browser, screenshots, measured coverage and an audit.

## Documentation and diagrams

| | hr-dot-net | hr-dot-net2 |
|---|---|---|
| User docs | User guide (2,731 words, 35 screenshots); admin guide (527 words) | README (711 words, with a table mapping each rule to where it is enforced) |
| Diagrams produced | Architecture, interactions, navigation, physical data model | None |

## Evidence and quality gate

| | hr-dot-net | hr-dot-net2 |
|---|---|---|
| `mde verify` | Every coverage row 100% | Can't run: not an MDE application |
| Audit | **Failed**: 18 fakes, most of them in the requirements and design documents (for example a stale ERD and a missing actor) | None |

## hr-dot-net3: Method 0.4.3, stopped

Built on 2026-11-14 with the same model, effort, client and permission mode as the other two. Prompted with `mde go`; the user answered "go" to confirm the architecture. The user stopped it after the first capability to save tokens.

**What it built:**

- **Requirements:** audited (15 genuine, 20 fake), all 20 Findings fixed by an agent, then re-audited (35 genuine, 0 fake). Policy gaps were answered by default and logged as Questions.
- **Architecture:** proposed and confirmed. .NET 10, ASP.NET Core, EF Core on PostgreSQL, React and Vite; Domain, Application, Infrastructure and Api layers.
- **Skeleton:** migrations and seed, JWT-in-cookie login with a dev bypass, logging, the error body, the React shell under `/hr/`, the `mde:*` scripts.
- **One capability of four:** Employee records, with its design and code. About 3,700 lines of C# and 1,700 of TypeScript. 150 tests pass with the app running: 46 unit, 59 API, 36 scenarios and 9 UI.
- **Not done:** `mde verify --current` still fails (Finding F-021), so its Targets stay started, not completed. Employee records was not audited.

**Performance of the build:**

| Part | Steps | ~Cost | Largest context |
|---|---|---|---|
| Requirements: audit, fix, re-audit | 88 | $6.80 | 194K |
| Skeleton | 132 | $13.20 | 364K |
| Employee records | 215 | $31.90 | 556K |
| Main session | 73 | $4.10 | 145K |
| **Total** | **508** | **~$56; ~$88 corrected** | |

The per-part figures are my original estimates. At consistent rates the total is about $88: Employee records $50, skeleton $21, requirements $10, main session $7.

Cache reads totalled 121M tokens: 76M of them in the Employee records agent alone.

**Why it was expensive:**

1. **Long-running agents.** Each of the skeleton and Employee records agents worked in one context that kept growing, up to 556K tokens, and re-read it on every step. It is the same pattern as hr-dot-net.
2. **Too much output required per capability.** The full design JSON, Gherkin scenarios run through Cucumber (a Node.js tool) beside xUnit, four test layers, and Feature tags. That came to 150 tests for one capability, against 64 for hr-dot-net2's whole app.
3. **Friction with the tools.** About 24 of the skeleton agent's commands read the `mde` tools' source code or help to learn formats the Method doesn't document. The architecture put the `mde:*` scripts in `app/package.json`, but the tools read the root one, which the agent found by failing.
4. **A branch bug, F-021.** Method 0.4 builds one capability at a time, but `mde verify --current` checks design completeness and coverage for the whole app, so a finished capability can't pass.
5. **Requirements fixed by an agent, then re-audited.** That cost $6.80 that hr-dot-net2 never spent. The Goal said "the requirements as given".

**Verdict:** the trims in 0.4.x cut words from the instructions, but they left the process that drives the cost. hr-dot-net3 spent about five times hr-dot-net2's whole build on a skeleton and one of four capabilities.

## hr-dot-net4: Direct build, in Codex

Built on 2026-11-14 and 2026-11-15 from step prompts ([instructions](../../../samples/hr-dot-net4/work/instructions.md)) on Method 0.4.3 as reference, with hr-dot-net3's validated requirements. Run in OpenAI Codex with GPT-5.6-Luna, reasoning low, then medium, then high. Model, harness, effort and process all differ from the other builds, so it is not a test of the Method's cost.

**How it went:**

1. The architecture: proposed well, 1,055 words, all eleven contract items; confirmed with one clarification.
2. The first build pass stopped after about 13 minutes with a skeleton and part of one capability, reported as "completed with a partial implementation".
3. It needed six corrective prompts, each naming a gap: keep building; restore the dropped `audit-trail` Feature; the missing pages; fix `mde verify`'s failures; authorization; and the original continue prompt, which arrived cut off.
4. Authorization: none until the user's sixth prompt; then JWT, role and record checks, with plaintext "demo" passwords.

**What it built:** the whole app, thin. About 680 backend lines and one 19 KB frontend file with six sections; 9 xUnit tests, one PowerShell API script and 5 browser flows.

**The evidence did not match the code.** `mde verify` reported 46 of 46 requirements tested, 26 of 26 operations through pages and frontend coverage at 100%. But the scenario report came from the build's own script, which marked every scenario passed when its suite passed, and the coverage came from the build's own script too.

**The audit** ran as an agent started from the build session, not in a new session: 39 genuine, 35 fake, 46 Findings, 16 of them blocking.

**Usage:** 166.5M input tokens (164.6M cached), 0.40M output, 1,176 model calls. That is 12 times hr-dot-net2's input for a much thinner app. On the Plus plan, about 8% of the weekly limit; not priced in dollars.

**What it showed:** `mde verify` trusts files the build writes, and no row measures authorization. Both are addressed by the [plan](mde-generation-approach.md) and its [verify design](verify-independence-design.md).

## Bottom line

| | hr-dot-net | hr-dot-net2 | hr-dot-net3 (stopped) | hr-dot-net4 (Codex) |
|---|---|---|---|---|
| Built | Whole app | Whole app | Skeleton + 1 of 4 capabilities | Whole app, thin |
| Model calls | 2,403 | 73 | 509 | 1,176 |
| Output tokens | 1.98M | 0.21M | 0.57M | 0.40M |
| Cost | ~$434 | ~$18 | ~$88 | Not priced (other vendor) |
| Corrective user prompts | 1 | 0 | 1 | 6 |
| `mde verify` | Honest: failed its audit (18 fakes) | Can't run | Honest: failed (F-021) | Misleading: near 100% from self-written reports; audit 35 fakes |

Between hr-dot-net and hr-dot-net2:

| Dimension | Better |
|---|---|
| Build cost and time | hr-dot-net2, by about 24× in cost |
| Architecture and code quality | hr-dot-net2 |
| Test sharpness (rules, concurrency) | hr-dot-net2 |
| Breadth of proof (browser, screenshots, coverage, audit) | hr-dot-net |
| Documentation and diagrams | hr-dot-net |
| Works with the Workbench | hr-dot-net only |
| Runtime performance | Not measured by either |

The Method's value was the proof, the documents and the contract. Its cost was the process: the step count, the repeated verifies and the whole re-audits. Method 0.4.3 (hr-dot-net3) did not cut it, and hr-dot-net4 showed that the proof itself can't be trusted while `mde verify` reads files the build writes. What comes next is in the [plan](mde-generation-approach.md).


----------------------
What hr-dot-net2 was told. No CLAUDE.md, no AGENTS.md, no Method: just the requirements folder and three prompts.

1 "using requirements folder as business requirements, generate a .net10 multi-layered application and postgres db"
2 "can you generate UI as well using asp.net", about 40 minutes later
3 "continue"