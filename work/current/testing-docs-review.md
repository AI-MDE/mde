# Testing, documentation and diagrams review: specify, imply, or generate?

The third part of the [Method modernization review](method-modernization-review.md), after the [architecture review](architecture-review.md). Made by Claude Opus 5.5 on 2026-11-13. The user asked:

- Did the one-prompt build produce tests of the same quality and coverage?
- Should the Method specify code and test coverage, or leave them implied?
- The same questions for documentation and diagrams.

Nothing in the Method has been changed; this is for review. Neither test suite was run for this review: the figures come from the files and from hr-dot-net's Evidence Package (`mde verify` 0.3.230, 2026-10-29).

## The two builds compared

Both builds started from the same requirements, which included the requirements diagrams (ERDs, state and use-case diagrams). Those diagrams were inputs, not something either build produced.

### Tests

| | `hr-dot-net` (the Method) | `hr-dot-net2` (one prompt) |
|---|---|---|
| Tests | 131 Gherkin scenarios (use cases, rules, Features, UI, operations) + 18 xUnit | 48 unit tests on the domain, 7 API acceptance tests, 9 UI workflow tests (64 test methods, some theories) |
| Business rules | 10 of 10 proven by scenarios, held and refused | Each rule tested at its boundaries (adjacent days, exactly 100% on one day, end before start…) |
| Concurrency and failure paths | Optimistic-concurrency Feature scenarios | Concurrent confirmations cannot over-allocate; a failed approval records nothing; a stale version is refused |
| Through the UI | **27 browser scenarios in Playwright**: 19 of 19 pages, 17 of 17 operations through a page, a screenshot after every step | 9 flows posting the Razor pages' forms through AngleSharp: no browser, no JavaScript, no screenshots |
| Stored data checked | 7 of 7 entities read back from the database | Through the API and the domain, not row by row |
| Code coverage | **Measured: backend 86%, frontend 94%** (threshold 80%) | Not measured (coverlet referenced, never run or reported) |
| Evidence a person can read | Evidence Package, coverage reports, screenshots, 15 audit reports | Test names only |
| Second agent's audit | Testing: 9 genuine, 1 fake | Not audited |

### Requirements coverage, one by one

The requirements hold 6 use cases, 17 operations and 10 business rules.

- **hr-dot-net:** the figures are from its Evidence Package, which `mde verify` computed.
- **hr-dot-net2:** it is not an MDE application, so `mde verify` can't compute its coverage. The figures are from reading its tests, test by test, against the requirements.

| Requirement | hr-dot-net | hr-dot-net2 |
|---|---|---|
| Use cases, end to end | 6 of 6, through the API and in the browser | 6 of 6 through the API (7 acceptance tests over HTTP and PostgreSQL), and 6 of 6 through the UI (9 workflow tests) |
| Operations | 17 of 17 through the API; 17 of 17 through a page | 16 of 17 through the API (Client read only through its page); the coordinator's cancellation only in a domain unit test |
| Business rules | 10 of 10, held and refused, through the API | 10 of 10 in domain unit tests, mostly both ways and at their boundaries; about 9 of 10 refused through the API (422, `rule` asserted for assignment commitment; *configured contact role* only in a unit test) |
| Authorization | Role and row scope by scenario | 403 by role (Coordinator creating an employee, HR reading reviews); row scope (a client sees a request only at its stage: 404 before, 200 after) |
| Concurrency | Optimistic-concurrency scenarios (stale version, 409) | Stale version (409), repeated decision (409), and two concurrent client approvals racing for the same capacity: one succeeds, one 422, one assignment |
| Pages | 19 of 19 pages in a real browser | 19 pages; the UI tests open 6 directly and follow forms and links from them. How many they reach can't be told without running them |
| Lines of test code | about 2,400 (features, steps, support, xUnit) | about 1,200 |
| Code coverage | Backend 86%, frontend 94% | Not measured: to measure it, run `dotnet test --collect:"XPlat Code Coverage"` |

In short:

- **Breadth of requirements: nearly the same.** Every use case and every rule is tested, and nearly every operation.
- **Depth on the rules and concurrency: hr-dot-net2 is ahead.** It tests at the boundaries, includes a real race test, and is half the test code.
- **The browser, page coverage, screenshots and measured code coverage: hr-dot-net is ahead.** It is the only one of the two that can show any of it.

### Documentation and diagrams

| | `hr-dot-net` | `hr-dot-net2` |
|---|---|---|
| User documentation | User guide (2,731 words, 35 screenshots); admin guide (527 words) | README (711 words: layers, a rule-to-safeguard table, how to run, pages per role); help text on the pages |
| Diagrams produced | Architecture, interactions, navigation, physical data model | None |
| Diagram quality | The audit found the requirements diagrams stale: entities missing from the ERD, an actor missing, two DOT files out of date. That is one of the 18 fakes | n/a |

## What the comparison shows

**1. Unprompted, the model writes good tests, but only enough to convince itself.**

hr-dot-net2's tests are, test for test, the sharper ones:

- they target the domain directly, at its boundaries;
- they include concurrency and rollback;
- their names read as specifications (`Client_approval_rechecks_capacity_and_records_nothing_on_failure`).

**2. What it doesn't do unasked is the breadth, the measurement and the evidence**:

- every page and every operation driven in a real browser;
- screenshots;
- a measured coverage figure;
- each write read back from storage;
- a report a person can check.

These aren't things a model forgets. They are a different goal: proving the app to someone else, not to itself. That goal is MDE's product (the Workbench shows the Evidence, and the user decides from it), so the Method has to ask for it.

**3. The Method's coverage numbers didn't prove quality either.**

- hr-dot-net reported 100% on every coverage row, and 86% and 94% lines.
- Yet its Evidence Package **failed**: the audit found 18 fakes.
- Most of them were in the requirements and design documents, not the tests. The testing audit itself found 9 genuine and 1 fake.

Coverage shows that the tests reach the code. Only the audit shows whether the code and the documents are right. Both are needed, and neither replaces the other.

**4. Documentation and diagrams appear only when asked for.** The model wrote no user guide and no diagrams when it wasn't asked. When it was asked, the diagrams it drew by hand went stale. That one is not a model problem: a diagram that restates structured data will drift from that data unless a tool draws it.

## Testing: specify the outcomes, not the mechanism

Specify what the Evidence must show, because the model won't produce it unasked and the product depends on it. Leave how the tests are written to the model and the stack, because it writes better tests that way.

**Specify** (in the Testing Target, as Checks that `mde verify` measures):

- **Every use case walked end to end through the UI in a real browser**, with a screenshot of each step. This is the user's evidence, and the user guide's pictures.
- **Every business rule proven both ways**, held and refused, the refusal naming the rule (`error.rule`), at its boundaries where it has them.
- **Every page and every operation exercised through the UI.** Today's "Pages tested" and "Operations tested through pages" rows.
- **Each entity's write path checked in the database once.** One test per path, not a tag on every scenario.
- **The failure paths the requirements imply.** Concurrency where two people can act at once, rollback where a use case writes more than once, refusal by role.
- **A code-coverage figure, measured, with a threshold** (80% lines, by default). It is cheap, objective, and catches untested code the other rows can't see. The threshold is the project's; the measurement is not optional.
- **Results in a format `mde verify` reads** (the raw-results contract in `app-runtime-scripts`), and a trace from each test to the use case or rule it proves. This is how the coverage rows are computed.

**Leave to the model and the stack:**

- The test framework and style: xUnit and Testcontainers on .NET, `cargo test` on Rust, Vitest and Playwright on Node.
- How the tests are layered: domain unit tests, API, browser.
- Whether scenarios are Gherkin. *See the decision below.*
- How the trace is written: a tag in Gherkin, a trait or attribute in xUnit (`[Trait("rule", "single-responsible")]`), a test name, a comment. Whatever the stack does well, as long as `mde verify` can read it.
- Fixtures, test data and step phrasing (today's `readable-test-data` rules).

**Drop:**

- Proving every promise of every Feature on every object that applies it. Instead, prove a shared Feature on its shared implementation, plus one object (as the [modernization review](method-modernization-review.md), Finding 2b, proposes).
- The tags no tool reads.

**A gap the comparison found.** The Method asks for rule tests through the API, but not for **domain unit tests at the rule's boundaries**, which is where hr-dot-net2's tests were strongest. With rules now on the domain types (0.3.163), say so: *every business rule is unit-tested on the domain type or rule unit that holds it, at its boundaries, without the database*. The `rules-in-domain` Check already asks for "unit-tested without the database"; make it a Testing Check too.

## Documentation: specify the deliverables, generate what can be generated

**Specify what exists, and for whom.**

- **A user guide**, by role and task: how each role does each of its use cases, with the screenshots from the end-to-end runs.
- **An operator guide**: install, configure (the `.env`), start, back up, upgrade.
- **A README** for developers: the structure, how to run, how to test, and where each rule lives. hr-dot-net2's rule-to-safeguard table is a good model; ask for it.

**Generate what is a projection of something already there:**

- the screenshots (from the end-to-end runs);
- the API reference (OpenAPI, produced from the types);
- the page inventory;
- the coverage reports.

**Leave to the model:** the prose, the structure of each guide, and the wording.

**Drop:** today's documentation Features (capability docs, change rationale, changelog, release notes, stale-doc detection) become one line each, or tools, as the modernization review's disposition says.

## Diagrams: generate the structural ones, author only the judgment ones

The Method has the model author all diagrams, and `mde render-diagrams` only renders the DOT it wrote. Most of these diagrams restate structured data the Specs or the application already hold. That data can be drawn by a tool every time, so it never goes stale and costs the model nothing.

| Diagram | Comes from | Who should produce it |
|---|---|---|
| Conceptual and logical data models (ERDs) | The entity specs: attributes, relationships, ABEs | **A tool**, from the requirements |
| State diagrams | An entity's states and transitions | **A tool**, from the requirements |
| Use-case diagram | The use cases' actors | **A tool**, from the requirements |
| A use case's behavior diagram | Its Flow, step by step | **A tool**, from an enhanced use case's structured Flow; the model only when the Flow is free prose |
| Physical data model | The migrated database schema | **A tool**, from the database (always true to what was built) |
| Navigation diagram | The pages and their links (the page inventory, the routes) | **A tool**, from the application's page inventory |
| Authorization matrix | The use cases' actors and operations | **A tool** (`mde authorization` already derives it) |
| Architecture diagram | The architecture decisions | **The model**: it is judgment |
| Interaction diagram | A flow that is not obvious from the architecture | **The model**, and only when asked (see the [architecture review](architecture-review.md)) |

**Why this matters.**

- The stale-diagram fake in hr-dot-net could not happen with a generated ERD.
- The requirements diagrams the Method has the model draw (a data model per ABE, a behavior diagram per use case, a state diagram per entity) become instant.
- `mde verify`'s "diagrams delivered and current" Check becomes trivially true for the generated ones.

The Workbench may already draw some of these from the Specs in its own views; check before building a second generator.

## Decisions for the user

1. **Test outcomes specified, test mechanism left to the model and the stack?** In particular, is a measured code-coverage threshold required (proposed: yes, 80% by default)?
2. **Gherkin: a product requirement or a test style?** The Method says tests "are the part users and developers read". If the Workbench shows scenarios to business users, Gherkin stays as part of the contract, written in plain business language. If nobody but developers reads them, let each stack use its own test framework, with traces as traits or attributes. That is cheaper and produced the sharper tests here.
3. **Domain unit tests at each rule's boundaries**, as a new Testing Check?
4. **Generate the structural diagrams with a tool** (ERDs, states, use cases, physical data model, navigation), so the model authors only the architecture diagram?
5. **Documentation as deliverables** (user guide by role and task, operator guide, developer README with where each rule lives), with the screenshots and API reference generated?
