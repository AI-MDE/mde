# MDE Review: Strategy, Targets, and Testing

**Status:** Decided, October 8, 2026: all three decisions approved and implemented (Method 0.3.81, tools 0.3.131); see [Decisions](#7-decisions-for-discussion)  
**Date:** October 8, 2026  
**Related:** [Unified Features Proposal](MDE-Unified-Features-Proposal.md)

## Purpose

Resolve two connected issues: the separation of authority between Strategy and Targets, and the ownership and application of testing requirements. This is a discussion document, not approval to change implementation.

## Current situation

The Method states that the selected Strategy is the single behavioral authority and Targets define what good output looks like. However, `method/strategy/guided.md` and `method/strategy/stages/testing.md` also prescribe detailed test requirements: API scenario coverage, browser tests and screenshots, database checks, page inventories, code coverage with an 80% default, and diagrams. Meanwhile, the Prototype Strategy makes formal testing optional. This creates duplication and unclear applicability.

## 1. Strategy versus Target

**Recommendation:** Strategy controls **whether, when, and how rigorously** work is performed. Targets describe **what qualifies as adequate output** when selected.

| Responsibility | Authority |
| --- | --- |
| Choose work activities, applicable Targets, sequencing, gates, and waivers | Strategy |
| Define quality standards and checks for an output | Target |
| Define reusable capability guarantees | Feature |
| Specify application-specific business behavior | Requirements |
| Select implementation mechanisms | Architecture and Design |
| Record executed checks and results | Evidence |
| Accept review decisions or material exceptions | User |

A Target cannot silently create a new workflow gate. A Strategy should reference the applicable Target rather than repeat its detailed quality criteria. Features may contribute check definitions to Targets without themselves activating those Targets. Keep the unresolved Feature classification and Feature-to-Target compilation questions in the separate Unified Features Proposal.

## 2. Testing: requirements versus verification timing

Distinguish **writing and executing tests during development** from **running formal verification and producing an Evidence Package**. Guided can defer formal verification without treating tests as dispensable. Controlled may demand verification at each stage. Prototype can allow informal demonstration without falsely claiming formal verification.

The Testing Target should own the concrete obligations, with explicit applicability:

- **Behavior:** cover applicable use cases, entity operations, business rules, and refusal cases.
- **API:** run API tests when an API is present.
- **UI:** run end-to-end browser flows when there is an interactive UI; screenshot requirements are controlled by the selected target or rigor.
- **Persistence:** verify committed and rejected writes directly when durable storage exists.
- **Security and concurrency:** cover relevant obligations and risks.
- **Coverage:** report measured coverage for instrumentable code, against a selected threshold. The existing 80% default should be explicit, not treated as proof of correctness.
- **Artifacts:** check applicable diagrams, inventories, schemas, and their freshness.

Do not count *not applicable* as *passed*. Do not treat a test tag or a high coverage percentage as proof of business behavior. If an existing baseline is relaxed or made conditional, record that as a deliberate decision, not an unnoticed downgrade.

## 3. Different strategies, shared quality definitions

| Strategy | Testing policy |
| --- | --- |
| Prototype | Lightweight demonstrations by default; formal testing and Evidence optional unless explicitly selected. |
| Guided | Develop relevant tests as work proceeds; run formal verification when requested and before release; record known gaps. |
| Controlled | Confirm applicable targets and verify each completed stage; require passing evidence or explicit waivers before release. |

The selected Strategy governs timing, gates, and waivers. The *same applicable Testing Target* governs the standard being evaluated, although Strategies may select different targets or additional checks.

## 4. Verification, audit, and review

**Verify:** scripts and executed tests establish specific claims against requirements, targets, and Feature promises.  
**Audit:** an independent agent judges concerns automation cannot settle, with a recorded witness.  
**Review:** the user's decisions, including approval and acceptance of material exceptions.

Evidence should report each required claim as **passed, failed, not run, not applicable, or waived**, along with the test/check, applicable scope, run identification, and supporting artifact. A mere count of tagged scenarios is inadequate.

## 5. Illustrative Method wording

**Strategy:** “Select applicable Targets and determine activity, timing, gates, verification rigor, and waiver handling. Refer to Targets for detailed output criteria. Do not copy testing standards into Strategy files.”

**Testing Target:** “Specify required behavioral, interface, persistence, security, coverage, and artifact checks for applicable outputs. Document applicability and evidence requirements; no check becomes a gate by itself.”

**Verification:** “Resolve Strategy, selected Targets, and applicability; run actual checks; preserve failed, missing, waived, and inapplicable states distinctly. Never report an unrun check as passed.”

## 6. Proposed implementation sequence (not authorized)

1. Compare `method/strategy/guided.md`, `controlled.md`, and `stages/testing.md` against `method/targets/app/testing.md` and `method/targets/app/evidence.md`.
2. Relocate detailed testing criteria to their owning Target/Feature definitions without discarding existing valuable requirements.
3. Retain only control, timing, Target selection, and waiver policy in the Strategies.
4. Clarify Prototype exceptions and Guided-versus-Controlled gates.
5. Adapt verification reporting to distinguish not-run, inapplicable, and waived checks.
6. Validate against a runtime prototype, full-stack prototype, API-only application, ServiceProvider build, and Controlled release.

## 7. Decisions for discussion

1. Confirm Strategy as the single owner of workflow controls and Targets as the owner of quality criteria.
2. Decide whether the existing stringent test baseline applies to every Guided/Controlled full-stack build or is conditional on interfaces, Goals, and selected Targets. I recommend explicit applicability without silently lowering standards.
3. Approve claim-level evidence reporting and separate verification, audit, and user review.

**Decided (October 8, 2026), all three approved:**

1. **Strategy owns workflow controls; Targets own quality criteria.** Recorded in [Strategy: Who owns what](../method/metamodel/work/progress/strategy.md#who-owns-what). The detailed testing rules left `strategy/guided.md` and the stage pages (`stages/testing.md`, `build-backend.md`, `build-frontend.md`), which now refer to the Testing Target and keep only timing, gates, and waivers.
2. **The baseline stays stringent and becomes explicitly conditional.** It is the [Testing Target's Baseline](../method/targets/app/testing.md#baseline): Behavior, API, UI, Persistence, Security and concurrency, Coverage (80% default, stated), and Artifacts, each with the application fact it applies on. An obligation whose condition does not hold is *not applicable*, said with why, never passed. Relaxing one that applies is a user decision.
3. **Claim-level evidence, with verify, audit, and review kept apart.** Every Verify Check has an id (`<feature>.<n>`, shown in `targets/verification/<target>.md`, listed in `targets/catalogue.json`). The Evidence Package reports each one as passed, failed, not run, not applicable, or waived, with its witness: the `mde verify` row it names, or the scenarios tagged `@check:<id>`. Only the user waives, recorded in `work/current/scope.json` `waived` ([Strategy: Waivers](../method/metamodel/work/progress/strategy.md#waivers)). A not-run Check keeps the Evidence from passing.

**Conclusion:** The Method's core separation is sound. Make its application consistent, especially in testing, so a standard is defined once, applied deliberately, and verified with real evidence.
