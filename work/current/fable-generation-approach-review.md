# Review of the MDE generation approach

Written by Claude Fable 5.2 on 2026-11-16, for the product owner. It reviews [mde-generation-approach.md](mde-generation-approach.md) against [verify-independence-design.md](verify-independence-design.md), [application-model-proposal.md](application-model-proposal.md), and my two earlier reports ([evaluation](fable-evaluation.md), [redundancy review](fable-redundancy-review.md)). Read-only: nothing was run or changed.

## Verdict

The plan is sound in direction and now consistent in its main idea: MDE examines, generates and supplies the contract, and the agent builds its own way. It addresses four of my five recommendations and most of the redundancy. Its weak point is not design but load. Before the re-run it asks for a new verifier, a probe, two new commands, a .NET template, a role and grant generator, a formats page, a rewrite of about 140 Features, a locked-list tool and a contract test, all built and tested by one person. Several of those are not needed to answer the question the re-run asks. The plan also leaves five things undefined that a build agent will hit on its first day: where the thin design comes from, how an applied optional Feature is proven, who marks a Target done, how the first capability can be audited inside `mde go` without breaking the audit's independence, and what the plain-prompt arm is allowed to use. I would cut the first release to the verifier, the probe and the formats page, test them on the four existing builds, and decide the rest from that.

## 1. Coherence

The plan holds together in outline. These points do not:

| # | Contradiction | Where |
|---|---|---|
| 1 | **"The thin design: the authorization and the page set, both of which `mde authorization` and the page inventory already produce."** `mde authorization` does produce `authorization.json` from the requirements. The page inventory does not exist independently: it is `evidence/built/inventory.json`, written by the builder, which the verify design stops trusting. The page set is `specs/design/page-set.md` (`tools/src/cli/check-facts.mjs`, line 133), which an agent authors today. So the thin design's second half has no producer | Plan §2; verify design, "Changes, file by file" |
| 2 | **The agent "never writes" the design, but writes the overlay.** The plan says "the agent never writes it"; the application-model revision says the overlay is "authored by the agent or a person". Neither says what the overlay may contain, where it lives, or when in the build it is written. An unbounded overlay is the design JSON again | Plan §2; application model, revision table and decision 18 |
| 3 | **`specs/design/` or `specs/model/`.** The application model's decision 3 replaces `specs/design/` with `specs/model/`; the plan and the verify design still read `specs/design/`. The plan should say which, and that the migration (open issue D) is not part of this work | Application model §3 and §12 D |
| 4 | **Application-model decisions the revision overturns but leaves standing.** Decision 8 (code generated from the Model only) and decision 17 (the design is the only source the runtime reads, against the contract's item 2) | Application model §11 |
| 5 | **Grants as packaged data need a consumer.** The template's "generic code reads both" the typed roles and the grants file. That makes the template own a model-driven authorization check, which is the application model's §9. But §9 also requires a configuration store, bounds and effective grants. The plan takes the first step of §9 without saying the rest is out of scope | Plan §2; application model §9 |
| 6 | **"The first capability is audited before the rest" inside `mde go`.** `mde go` "runs through to the Goal, stopping only where a decision is the user's", and the audit is "a fresh agent... its report final". If the builder's session starts the auditor, it is hr-dot-net4 again (the build session pressed the audit subagent four times). If the user starts it, `mde go` stops there, and the plan should say so | Plan §3 |
| 7 | **`--skeleton` checks endpoints the contract does not yet have.** `/__mde/session` and `/__mde/operations` are still "decisions for the user" in the verify design, yet the plan lists them as checked. Also, `/__mde/session` "gives a credential for each role" needs a seeded person per role, while "the skeleton step adds no domain code" and seed data arrives with each capability. A role whose person is an Employee has no person until Employee records is built | Plan §2; verify design, part C and decision 2 |
| 8 | **Scoped verify and the probe.** Part D scopes rows to the current capability; part C's "Operations exposed: every operation in the requirements" is not said to be scoped. After the first capability the probe would fail on the other three | Verify design, parts C and D |
| 9 | **Locked list and "reads the rest of the Features only where they apply".** With brief Features compiled into Targets and `features/` forbidden, there is no "rest" to read selectively: the builder reads the Targets in scope. The sentence is left over from the step-0 design | Plan §3, first two bullets |

## 2. My earlier findings

**The five recommendations (evaluation):**

| Recommendation | Status |
|---|---|
| 1. Make `mde verify` independent; add an authorization row and a "source found" row | **Addressed**, in detail |
| 2. Keep Gherkin executable with the stack's runner | **Addressed.** One caution: two runners (Reqnroll and playwright-bdd) means two step-binding sets on .NET; see section 5 |
| 3. Generate the design; thin design until then | **Partly.** Decided, but the thin design's page set has no producer (section 1, row 1) and `mde design` is "Later" with no scope |
| 4. Generated locked list; verify per capability; audit the first; cap context | **Addressed**, with the gap in row 6 |
| 5. Controlled re-run | **Partly.** One model and frozen inputs: yes. Two runs per arm is thin; I asked for three. The hidden black-box suite is replaced by the probe, which covers authorization and exposure only, not behavior. Mutation score is "once that tool exists" |

**The gaps from the redundancy review (§7):**

| Gap | Status |
|---|---|
| 1. How an applied optional Feature is proven (`@feature:<id>/<promise>`) | **Open.** The locked list keeps the Feature from being dropped; nothing says how its promises are measured under the new readers |
| 2. Who marks a Target done | **Open.** The plan never mentions `work/targets.json`. hr-dot-net4 graded nothing for this reason |
| 3. Record scope | **Deferred** to "Later", with no interim instruction or audit question |
| 4. UI conventions unmeasured | **Open.** Implied to stay in the Targets; not said |
| 5. Stacks without a template | **Addressed** (the compact contract; step 4 of the skeleton check) |
| 6. The three new contract endpoints | **Addressed** through the template and `--skeleton` |
| 7. Domain content: seed, event journal, guides | **Partly.** Seed per capability and the guides are covered; the event journal is not mentioned |
| 8. The hand-off format | **Partly.** "Status records the current step"; the content of a hand-off is not specified |
| 9. The Prototype Strategy | **Open.** Not mentioned |

Also from that review: the Features that contradict the new verifier (`gherkin-traceability`, the Baseline's inventory row, `end-to-end-tests`, `use-case-execution-report`, the contract's item 3) need to be listed by name. A builder that follows them writes files the verifier ignores.

## 3. Feasibility and sequencing

**The order is right in principle** (verifier, then generation, then process, then the re-run) and too wide in practice.

**The critical path** to the re-run:

1. Native result readers and raw coverage (verify design, parts A and B).
2. The contract additions and the probe (part C).
3. The formats page.
4. Scoped verify (part D), if the Method arm verifies per capability.
5. The strategy page and the compiled Targets the Method arm reads.

Everything else can follow the re-run: the .NET template, `mde skeleton`, `mde verify --skeleton`, the role and grant generator, the 50-word Feature rewrite, the compile-script limit and the link test.

**The riskiest piece is the domain-free .NET template with generated roles and grants.** It is a small product: ASP.NET Core, EF Core, React, JWT login in two modes, a generic authorization check that reads packaged grants, a generic seed runner, logging, the error body, and a passing smoke test, kept current with .NET and the contract. It also decides the app's architecture in advance, which the Architect step is supposed to propose. And it distorts the experiment: if only the Method arm gets the template, the re-run measures the template, not the Method.

Second riskiest: **the probe's assumptions about real apps.** "Authorization before validation" is not how every framework behaves by default (ASP.NET model binding can return 400 before an authorization handler that needs the record). Record-scoped grants will show as "allowed" to the probe and as 403 or 404 in the app. Expect a round of false failures.

**The smallest first release that proves the approach:**

- Tools: parts A, B and C of the verify design, and the formats page.
- Trial, with no new builds: run it against the four existing apps. The prediction is on paper: hr-dot-net4 fails the probe and the thinness rows; hr-dot-net passes its scenarios and shows real coverage; hr-dot-net2 cannot be probed until it has the three endpoints.
- Then one cheap build: the plain prompt plus the contract and the formats page, on Opus 5.5. If that passes the probe near hr-dot-net2's cost, the examiner idea is proven, and it becomes the baseline arm. It costs about $20 and needs no Method change.

## 4. Will it meet its own bar?

**The bar: at most 2× the plain prompt plus the contract, the probe passing, no blocking audit Findings.** I think the cost bar is reachable and the third condition is the one most likely to fail.

- **The baseline will rise.** hr-dot-net2 cost about $18 with header-based identity, no browser tests and no contract. With the contract, real login, the probe to satisfy and browser walks, expect $30 to $45. So the Method has roughly $60 to $90.
- **What the Method arm adds on top of the baseline:** Validate and Architect (hr-dot-net3: about $10 for requirements with fixes; less without), a scoped verify twice per capability, the first-capability audit and the final audit, and the docs. hr-dot-net's audits cost $1.50 to $19 each, typically $8 to $13. Two audits at the old size would use a quarter of the budget.
- **What could make it miss:**
  1. **Audit breadth.** If the audit still judges 100-plus concerns across eleven Targets, it will cost too much and will find something blocking. "No blocking Findings" needs a definition of blocking fixed before the run, and it is judged by a non-deterministic agent on two runs.
  2. **Context growth.** Nothing enforces the 200K hand-off. hr-dot-net3's Employee records agent reached 556K and cost $50 alone.
  3. **Test volume.** "No test-count mandates" removes the instruction, but the Testing Baseline still asks for every operation through a page and every write read back. That is where hr-dot-net3's 150 tests came from.
  4. **Verify retries.** A verify that starts the app, runs every suite and probes is slow; hr-dot-net4 ran twelve.
  5. **Two runs per arm.** A 2× threshold cannot be judged from two samples when single runs vary by that much.
- **A missing half of the bar.** "If the Method's run doesn't beat the plain prompt plus the contract on quality, what it adds is overhead." Both arms face the same probe and audit, so the plain arm may pass both. The plan should say what "beats" means: fewer audit Findings, a higher mutation score, the documents, or fewer corrective prompts.

## 5. Simplicity

- **Too many new tool surfaces at once:** `mde skeleton`, `mde verify --skeleton`, `mde verify --current`, `mde design`, the probe, the locked list, a roles generator. `--skeleton` is a subset of what the first scoped verify would report anyway. One `mde verify` that says "no app yet" or "skeleton incomplete: these items" would do.
- **The five-branch skeleton instruction** is the kind of procedural rule the plan removes elsewhere. With a template it reduces to "if `app/` is empty, run `mde skeleton`".
- **The periodic Method review** needs a record nobody has specified: each audit question's verdict, per build, with the model. Without a one-line format (for example `evidence/audit/verdicts.json`) and a command that tallies it, the product owner will be reading audit reports by hand.
- **Two Gherkin runners on .NET.** playwright-bdd is a Node tool, so the Node toolchain does not fully go. Reqnroll with Playwright for .NET would be one runner and one language; it is worth deciding before the template is written.

## 6. What is missing

**For the build agent** (beyond the open gaps in section 2):

- The overlay: its file, its allowed content, its limit.
- The scenario tags the new readers need, listed in the formats page.
- What to do when the probe disagrees with a sensible implementation: a Finding, not a silent workaround.

**For the Workbench:**

- A page-set source while the thin design is in force.
- Views for the new evidence: the probe matrix and the "reported by the app" state.
- Whether it reads `specs/design/` or `specs/model/` during this work.

**For the user:**

- The plain-prompt arm's exact inputs, written down before the run, including whether it gets the template.
- The audit prompt and the definition of a blocking Finding, frozen with the other inputs.
- A statement on the Prototype Strategy and the `mde-runtime` stack: unchanged for now, or in scope.
- Whether an app built before this can still pass (its probe rows read "not available").

## Changes to make to the plan, ranked

1. **Cut phase 2 and 3 out of the path to the re-run.** In "Phasing", mark the template, `mde skeleton`, `--skeleton`, the roles and grants generator, the 50-word rewrite and the link test as "after the re-run". Keep before it: verify parts A to D, the formats page, the strategy page, and removal of the Features that contradict the verifier.
2. **Add a step before the re-run: "Trial on the four existing builds, then one plain-prompt-plus-contract build."** State the expected result for each, as in section 3.
3. **Fix the thin design.** Replace "the page inventory already produces" with a named producer: either the agent authors `specs/design/page-set.md` (one small file, said plainly), or a tool derives it from the requirements. State `specs/design/` as the location for this work.
4. **Define the overlay** in one paragraph: file, permitted keys, and "not written during the re-run".
5. **Resolve the first-capability audit inside `mde go`:** add it to the stops ("the first capability's audit is started by the user in a new session, or by `mde go` as a fresh agent whose report is never revised"), and say which.
6. **Add a section "Proof of applied Features and Target records":** keep `@feature:<id>/<promise>` read from native results (or name its replacement), and state that `mde verify` grades every Target in the locked list without waiting for `completed`.
7. **Scope the probe in `--current`:** one sentence in the verify design, part D.
8. **Seed a person per role in the skeleton,** or have `/__mde/session` return "no person yet" for a role whose entity is not built, and let `--skeleton` accept it.
9. **Tighten the bar:** define "beats on quality" and "blocking"; give the audit a fixed concern list and a cost ceiling; use three runs per arm, or state that two runs can only show a difference larger than 2×.
10. **List the Features to change with the tools,** by name, from the redundancy review's section 3, in the verify design's file table.
11. **Add a verdicts record** for the periodic review: one file per audit, one line per question, and a tally command.
12. **Bring application-model-proposal.md into line:** mark decisions 8 and 17 as revised, and state that §9's configuration store is out of scope for this plan.
13. **Delete the sentence** "It reads the rest of the Features only where they apply to the capability it is building."
14. **Add one line each** on the Prototype Strategy, record scope, the UI conventions and the event journal: unchanged, and how each is checked meanwhile.
