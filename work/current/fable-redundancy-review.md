# Redundant logic in the MDE Method

Written by Claude Fable 5.2 on 2026-11-16, for the product owner. It reviews Method 0.4.3 (branch `method-lean`, `c:\mde\ws\mde\method\`) against the approved plan ([the plan](mde-generation-approach.md), [verify independence](verify-independence-design.md)). Read-only: nothing was run or changed. Word counts are from `wc -w`; Feature classifications are from each Feature's front matter and its compiled section, not from a line-by-line reading of all 144, so the per-Feature dispositions should be confirmed as they are acted on.

## Summary, ranked by words saved

Under the plan, a build agent on a full stack can stop reading about 30,000 of the roughly 47,000 words the Method sends it to today. Of the 144 Features, 93 stop being instructions, 18 merge into a page that already says the same thing, and 33 stay.

| # | What is redundant | Disposition | Features | Words the build agent no longer reads |
|---|---|---|---|---|
| 1 | Design-authoring rules: the four design Targets and the design metamodel | Move to the tools (`mde design`); keep a thin design until it exists | 22 | ~11,500 |
| 2 | The compiled verification views (`targets/verification/`) | Tools only; the agent reads `mde verify`'s output | — | ~6,500 |
| 3 | Process pages: stages, `go`, `proceed`, Target records, the verify loop stated six times | Merge into one strategy page | — | ~4,000 |
| 4 | The requirements Target, read during a build | Read in the Validate step only; format concerns to `mde verify` | 12 merged | ~3,700 |
| 5 | Evidence and test plumbing the new `mde verify` does itself | Move to the tools; one formats page | 15 | ~2,600 |
| 6 | Start, configuration, login and base-path mechanics | Move to the stack template; the contract keeps one line each | 11 | ~2,600 |
| 7 | Checklist Features a current model does unasked | Audit questions | 32 | ~1,300 |
| 8 | Dead material: an off Feature, Features that compile nowhere, Method-change Features shipped to apps | Delete or move out | 13 | small, but it confuses |

"Today" is: bootstrap, the Guided Strategy, its five stage pages, three commands, the contract, the UI conventions, the app, design, architecture and requirements Targets in scope for `dotnet10`, the verification views, and the design and work metamodel pages that `bootstrap.md` tells the agent to read before writing a Spec. The whole Method is about 172,000 words without the changelog; the agent never reads most of it.

## 1. Duplication: one rule, many places

| Rule | Where it is stated now | The one place |
|---|---|---|
| Verify your own work: run, fix, run once more, then a Finding | `bootstrap.md` step 5; `strategy/guided.md` ("Verifying and auditing"); `commands/go.md` items 3 and 5; `commands/verify.md`; `README.md` ("Single behavioral authority"); the `AGENTS.md`/`CLAUDE.md` template (see `samples/hr-dot-net3/AGENTS.md`) | The strategy page. The template says only "read `bootstrap.md`" |
| Nothing is met by its shape (placeholder, stub, empty handler) | `bootstrap.md` step 6; `guided.md` rule 2; the header of every `targets/audit/*.md`; `use-case-step-adapter`; `static-vs-executable-classification` | The strategy page, once; the audit header keeps its own wording for the auditor |
| Target records: `started`, `completed`, `verified`, `audited` | `bootstrap.md` step 3; `guided.md` ("The Targets' records"); `commands/go.md` item 3; `commands/proceed.md`; `metamodel/work/progress/targets.md` (1,146 words); `metamodel/work/progress/strategy.md` (1,082) | `metamodel/work/progress/targets.md`, for the tools. See section 4: the agent should not set them at all |
| Questions: take the default, record it, stop only for four kinds of decision | `guided.md` ("Questions"); `commands/go.md` item 4, nearly word for word | The strategy page |
| The contract's eleven items | `architecture/overview.md`, and again in the Feature each item links to, and again in the compiled Target. Examples: logging is item 7, `features/server/logging.md` and `targets/app/server.md`; the error body is item 8, `features/api/business-rule-responses.md` and the optional Feature `standard-errors` | `architecture/overview.md` for what must hold; the formats page for exact shapes. The Features become the template's specification |
| Each rule held and refused; each write read back; a screenshot per step; each operation through a page | Four times inside one page, `targets/app/testing.md`: the Baseline table, then `end-to-end-tests`, `readable-test-data` and `test-scenarios`. Again in `strategy/stages/capabilities.md` step 3 and `metamodel/evidence/coverage.md` | The Baseline table in the Testing Target |
| A requirement concept's format (entity, use case, role, rule, capability, ABE and others) | `features/business-requirements/<concept>.md` (12 Features, 3,803 words) and `metamodel/requirements/<concept>.md` (16 pages, 4,957 words) | The metamodel page. I did not compare each pair line by line: unsure how much is literally repeated |
| Optimistic concurrency; audit history | `features/persistence/optimistic-locking.md` and `optional-features/data/optimistic-concurrency.md`; `features/persistence/audit-history.md` and the optional Features `audit-trail` and `status-history` | The optional Feature. It already states the meaning, the realizations and the promises |
| UI conventions | `architecture/ui.md` (1,296 words) and nine `features/ui-design/` Features (2,821 words) | `architecture/ui.md` |

One contradiction sits under this. `bootstrap.md` tells the agent not to read `features/` ("Everything they require is in the compiled Target, in one place"). Yet `architecture/overview.md` links into 12 Feature files, and the compiled app Targets link into 18. An agent that follows the links reads both copies. hr-dot-net3's skeleton agent did.

## 2. Logic a current model does unasked: audit questions

The modernization review listed 38 Checklist Features. Four of the names it gives no longer exist (`cross-cutting-concerns`, `shared-access-enforcer`, `context-propagation`, `user-identity`). I count 32 that are present and belong here:

- **API (4):** `endpoint-contracts`, `openapi-contract`, `request-response-validation`, `status-code-discipline`.
- **Server (4):** `boundary-validation`, `thin-routes-fat-services`, `logging` (the contract's item 7 keeps the one line that matters), `stack-conformant-source`.
- **Persistence (3):** `constraints-and-keys`, `versioned-migrations`, `persistence-integration-test`.
- **Integration (6):** `adapter-isolation`, `compatibility-versioning`, `contract-and-failure-tests`, `idempotency-and-retries`, `reconciliation-path`, `secrets-and-timeouts`.
- **Web UI (8):** `actionable-controls`, `ui-states`, `date-display-format`, `design-system-styling`, `live-page-navigation`, `object-info-metadata`, `real-dataset`, `row-selection-affordance`.
- **Testing (3):** `coverage-threshold` (the tool computes it), `test-style-by-layer`, `build-and-regression`.
- **Documentation (1):** `release-notes`.
- **Deployment (3):** `cloud-deployment`, `containerization`, `orchestration`.

**Disposition:** each becomes one audit question in `targets/audit/`, and leaves the app Target. The earlier cleanup already cut their compiled text to a line or two each, so this saves only about 1,300 words. The real gain is fewer rules for the agent to weigh.

**A caution from hr-dot-net4.** Its audit found raw ISO dates on pages, no structured logging and EF entities returned from routes. So "a model does this unasked" held for Opus in hr-dot-net2 and not for the Codex run. The audit question must stay for every one of the 32.

## 3. Logic the tools will own

**`mde design` (22 Features).** All nine `features/application-design/`, `api-design-rules`, three persistence-design Features (`persistence-design-rules`, `schema-from-entities`, `storage-view-model`) and all nine `features/ui-design/`. With them go the four design Targets (5,802 words compiled) and, for the agent, the `metamodel/design/` pages (about 6,000 words), which become the generator's specification.

- **Keep until the generator exists:** `the-page-set` and `operation-coverage`, for the thin design.
- **Keep as one line in the build step:** `policy-stays-in-requirements` (missing policy is a Question, never a design choice).

**`mde verify` and the probe (15 Features).** These tell the builder to produce or arrange exactly what the new verifier will do itself, or refuse to read:

- **Testing (9):** `captured-command-output`, `running-the-tests`, `static-vs-executable-classification`, `test-correlation-id`, `ui-screenshots`, `use-case-execution-report`, `use-case-step-adapter`, `gherkin-traceability`, `required-operation-ui-coverage`.
- **Documentation and evidence (4):** `code-coverage-matrix`, `evidence-attachment`, `stale-doc-detection`, `test-coverage`.
- **Others (2):** `readiness-logs`, `okf-compliance`.

Several of these now contradict the plan and must change in the same release as the tools:

- `gherkin-traceability` says the scenarios are "run by Cucumber".
- The Testing Baseline's UI row requires the builder to write `evidence/built/inventory.json`.
- `end-to-end-tests` has the frontend "leaving its coverage in `evidence/coverage/raw/frontend/`".
- `use-case-execution-report` asks for "a Cucumber report per suite under `evidence/tests/`".
- The contract's item 3 says each script leaves "what it produced where `mde verify` reads it".

**The stack template (11 Features).** `base-path-routing` (938 words), `dev-login-page` (982), `env-contract` (749), `runnable-migrate-seed`, `app-start-contract`, `install-dev`, `app-runtime-scripts`, `data-source-switch`, `standard-root-operations`, `role-switcher`, `user-profile-header`. Together 5,548 source words. They stay in the Method as the template's specification, and as a compact contract for stacks with no template.

**`mde render-diagrams` and `mde authorization`.** These already exist. The agent is still told to author the navigation and physical data model diagrams (`ui-design/navigation-diagram`, the Artifacts row of the Testing Baseline). Both can be generated from the design once `mde design` exists. Until then, keep them.

## 4. Process logic the plan replaces

| Today | Under the plan | Disposition |
|---|---|---|
| Five stage pages (`strategy/stages/`, 1,520 words) plus `guided.md` (1,232) | Five steps: Validate, Architect, Build, Audit, Docs | Merge into one strategy page of about 900 words. Delete the stage pages |
| `commands/go.md` and `commands/proceed.md` (768 words): fresh context per step, standing approval | Each step is a command with a stop; hand off past about 200K | Delete both; one short page per step command, or a table in the strategy |
| The agent sets `started` and `completed` in `work/targets.json`; only completed Targets are graded | A generated locked list; `mde verify` grades what is in scope | Move to the tools. In hr-dot-net4 nothing was graded because no Target was marked completed (`evidence/README.md`: "No Target is completed yet"). The plan does not say what replaces the records: see section 7 |
| The audit table in `guided.md`: six occasions | The first capability, then the whole, then a focused re-audit for a blocking Finding | Three rows, in the strategy page |
| Feature-promise tags `@feature:<id>/<promise>` on scenarios | Not addressed by the plan | Keep for now: see section 7 |
| Scenario tags read only by the old coverage rows: `@page:<page>`, `@<entity>.<operation>`, `@refusal`, `@e2e` | The probe finds operations; the runner's results identify browser tests | Delete from the agent's rules once the tools stop reading them. Keep the use-case tag, `@rule:<id>` and `@storage`. Unsure which of these the new readers will still need: the design names "title and tags" without listing them |
| "Requirements: audit, fix, re-audit" in `strategy/stages/requirements.md` | Findings to the user; nothing fixed unasked; no re-audit | Rewrite that step |
| `metamodel/work/progress/strategy.md` (1,082 words): changing Strategy, staged verification | Two Strategies remain, Prototype and the lean build | Trim to what the Workbench reads |

## 5. Metamodel and Spec-format rules

The test is whether a tool or the Workbench reads the format.

**Keep, because `mde verify` already measures them** (the Business requirements rows in any `evidence/README.md`): OKF front matter and types; ABE folders and the Primary Entity; the entity's attributes table, key, relationships table and state enum; use-case actors and invoked operations; role files; rule ids; the capability overview's ABE list; resolving links; the DOT diagrams. These are also what the probe and `mde design` will read, so they matter more under the plan, not less.

**Move from the audit to `mde verify`.** `targets/audit/business-requirements.md` has 33 concerns in 1,643 words. Several restate a mechanical row: ABE placement, the relationships table's columns, "each capability's overview lists its ABEs". The plan already says this. These are the kind that produced 11 of hr-dot-net's 18 fakes.

**Keep as audit questions about meaning:** a rule that is specific and not circular; an event that is not a mirrored state change; a capability that is not boilerplate.

**Unsure whether anything reads them; confirm against the Workbench before cutting:**

- an ABE's `## Levels`;
- a role's "responsibility, goals, permissions and constraints, decisions" sections;
- the glossary;
- the workflow pages;
- `business-transaction-analysis`'s test conditions (1,730 words, the longest requirements Feature).

**Keep as know-how:** `industry-patterns` and `role-success-factors`. hr-dot-net2 built its dashboard calculator from the role success factors, so they are requirements content, not format.

## 6. Dead or contradictory material

| Item | Evidence | Disposition |
|---|---|---|
| `features/business-requirements/enhanced-use-case.md` | `status: off`; 1,083 words; nothing links to it; 8 broken links inside it; it says both "`status: preview`" and off | Delete, or move to `work/future/` |
| Six Features that compile into no Target (empty `impacts`) | `capability-docs`, `change-rationale`, `changelog`, `dependency-resolution`, `model-derived-data-pipeline`, `ui-shared/operation-coverage`; 1,328 words | Delete, or give each a Target. `dependency-resolution` has a Check worth keeping as an audit question |
| Six `features/method/` Features and the `method-change` Target | They govern changes to the Method itself, yet ship in every app's copy and catalogue. hr-dot-net4's plan had to "drop" `method-change-checks` and `method-internal-consistency` | Move out of the copy `mde update` installs in an application |
| `evidence-package.md` still explains "the retired `@check:<feature>.<n>`" | `metamodel/evidence/evidence-package.md`, line 42 | Delete the sentence |
| Authorization tests are conditional | The Testing Baseline: "Security and concurrency: the Specs or the design name them". The contract's item 6 requires enforcement always | The probe settles it; delete the condition |
| "Commands express user intent; they do not add behavioral rules" | `bootstrap.md` ("Authority and boundaries"); `commands/go.md` adds rules (a fresh context per step, defaults for questions) | Resolved by merging the commands into the strategy |
| Broken links | 19 in all; apart from the 8 above, they are example paths in `markdown-dsl.md`, `metamodel/requirements/model/entity.md` and `workflow.md`, and two real ones in `metamodel/work/progress/goal.md` | Fix the two in `goal.md`; mark the examples as examples |
| `method/README.md` (1,530 words) | Restates bootstrap's authority rules and the area definitions; nothing links to it | Keep for people; make sure no agent page sends the agent there |

## 7. What the plan overlooks and the agent still needs to be told

1. **How an applied optional Feature is proven.** Forty optional Features state promises proven "by a passing scenario tagged `@feature:<id>/<promise>`". The verify design does not mention this row. Either the tag stays, with the native readers carrying it, or the probe grows per-Feature checks. Until it is decided, `audit-trail` on Employee can be dropped again, as in hr-dot-net4.
2. **Who marks a Target done.** The plan's locked list says what cannot be dropped, not how `work/targets.json` is filled. If grading still waits for the agent's `completed`, a build can again show "nothing is graded".
3. **Record scope.** The probe checks role by operation. "An employee sees only their own requests" (`own-records-only`) is deferred. It needs an instruction and an audit question until the record-scope probe exists.
4. **The UI conventions.** Nothing measures the contract's item 9 or `architecture/ui.md` until the browser-level probe. The agent builds the pages, so `ui.md`, `stable-selectors`, `reference-display`, `lifecycle-transition-control`, `operations-against-data` and `governed-values-from-specs` stay as instructions.
5. **Stacks with no template.** Only `dotnet10` and the Node stack get one. On `rust-loco`, `cloudflare` and `nest-carbon` the agent still needs the eleven template-owned Features, as a compact contract in the formats page.
6. **The three new contract endpoints.** `/__mde/operations`, `/__mde/session` and authorization before validation are new instructions; on a stack without a template the agent must be told them.
7. **Domain-specific content no tool can generate:** seed data (`meaningful-seed-data`), the business-event journal (the contract's item 10), the user and operator guides.
8. **The hand-off.** "Past about 200K, hand off to a fresh agent" needs the Status format (`metamodel/work/progress/status.md`) and one sentence on what the next agent reads.
9. **The Prototype Strategy.** The plan is silent on it. It carries its own triple statement: `features/prototype/prototype.md` (2,362 words), `targets/app/prototype.md` (2,406) and `strategy/prototype.md` (1,632). I did not review it against the plan.

## Totals

**Features (144: 138 application, 6 Method-change):**

| Disposition | Features | Source words |
|---|---|---|
| Move to the tools: `mde design` | 22 | 8,235 |
| Move to the tools: `mde verify` and the probe | 15 | 3,229 |
| Move to the stack template | 11 | 5,548 |
| Make an audit question | 32 | 6,166 |
| Delete (off, or compiles nowhere) | 7 | 2,411 |
| Move out of the application's Method copy | 6 | 873 |
| **No longer instructions to the build agent** | **93** | **26,462** |
| Merge into the page that already says it | 18 | 6,569 |
| Keep | 33 | about 16,600 |

**Pages the build agent stops reading: about 41.** Five stage pages, two commands, four design Targets, the Evidence Target, 18 verification views, and about 11 design metamodel pages.

**Words:** about 47,000 today, about 15,000 to 17,000 after. The remainder is the contract, the UI conventions, one strategy page, the formats page, and trimmed API, persistence, server, web UI, testing and documentation Targets.

**Least certain:**

- The requirements-concept merge (I did not diff the Feature and metamodel pairs).
- Which scenario tags the native readers will still need.
- Whether agents in practice read `targets/verification/`. `bootstrap.md` tells them to when verifying; if they don't, item 2 of the summary saves nothing.
- The Spec sections listed as unsure in section 5.
