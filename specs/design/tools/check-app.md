---
type: design
title: mde check-app — the application tested mechanically from its design, and a story per use case
status: steps 1 to 3 built (2026-12-11, tools 0.4.97-0.4.99): pages, navigation, the API, the stories; the Method's part (step 4) proposed
---

# `mde check-app`

**The idea** (Ralph, 2026-12-11): "we should perform testing after it completes generation of our runtime, ensure all
pages are loading, taking screenshots and verify navigation, and use cases are doable; this is all mechanical, same
with api calls"; then "why not generate a user-story per use case with screenshots?"

On the MDE runtime the application *is* its design, so everything a test needs is already written down: the pages
(the page catalog), who sees what (the navigation, the access control), what each operation does and from which state
(the entities, their transitions), and what each use case does, step by step. `mde check-app` derives the tests from
that and runs them against the running application. The agent writes none of them; it writes only the **scenarios**
(the data a use case's steps enter) and the tests of its own code (a custom operation, a code rule).

## What it checks

Against the running application (started if it isn't, as `mde prepare`'s dry run does; stopped after if it started
it), on a **scratch copy of its data**, so nothing it does stays in the application's records.

| Part | From | Checks | Writes |
|---|---|---|---|
| **pages** | the page catalog (`/meta/ui/catalog`), per role | each page opens in a headless browser (Playwright, its own) with no error shown, no failed request, no console error, and no required panel empty when there is data for it | a screenshot of each, `evidence/check-app/screens/<role>/<page>.png` |
| **navigation** | each role's `landing` and `menu` (ui.json), the catalog's links | every menu entry and landing page resolves to a page that role may see; every link a page offers lands on a page | the role's menu, as seen |
| **api** | the access control, each entity's operations and transitions | each operation allowed for a role that has it, refused (`403`) for one that hasn't; each transition accepted from its `from` states and refused from another; a read of each entity's list and of one record | the calls made and their answers |
| **stories** | the use cases, their scenarios (below) | each use case played through the pages as its actor, step by step, to its outcome; each alternative flow the same | a story per use case (below) |

A **rule** is proven through the stories: a scenario step that should be refused says so (`refused: <rule id>`), and
`mde check-app` checks the refusal names the rule. Rules with no scenario are listed as not proven, not passed.

**Nothing is faked.** A step only a person can judge (an adjuster inspecting photos) is shown with its screen and
marked *needs a person*; a step that cannot be done through the pages stops the story there, with the screen where it
stopped, and fails the use case.

## A story per use case

For each use case, written to `app/docs/stories/<use-case>.md`, the pictures beside it in `app/docs/stories/<use-case>/`:

- its title, actor and goal, from the use case;
- each step: **the use case's own words**, then the screenshot of the page as the actor does it (the list where the
  record is chosen, the form as filled, the record after the operation), and what changed (the record's state);
- the outcome; then each alternative flow the same way.

The text is the use case's own and the scenario's: nothing is written by an AI when it runs, so it costs no model
usage and is regenerated whenever the design changes. It serves four readers at once:

- **the user judging a prototype**, who reads the stories instead of clicking through every page;
- **the audit**, which judges usefulness per task (how many steps, a detour, the records a step needs together) beside
  the page screenshots ([`mde audit`](../../../method/commands/audit.md), *The UI is judged from its screens*);
- **testing**, since a story that completes is the use case proven through the UI;
- **the user guide**, whose "how do I…" sections are these stories (and the pages' *How do I…* can show their
  pictures).

## The scenario: what each step enters

The one part that isn't mechanical is the data a step enters (an amount, a reason, a date). The tool doesn't make it up
(the design is used exactly as written: [framework first](../../architecture/framework-first.md)). The agent writes a
short scenario per use case, agreed with the requirements, in `specs/design/scenarios/<use-case>.yaml`:

The scenario is Markdown, as the rest of the Specs (decided while building: no YAML reader in the tools, and the Specs
are Markdown): front matter naming the use case and its actor, then a table:

```markdown
---
type: scenario
useCase: conduct-performance-review
actor: peopleManager
---
| Step | Operation | Record | Values |
|---|---|---|---|
| 1 | Employee.read | Morgan Lee | |
| 2 | PerformanceReview.create | | employee: Morgan Lee; reviewDate: 2026-12-15; summary: … |
| 3 | PerformanceReview.read | created | |
```

(The first sketch, in YAML, kept for its comments:)

```yaml
useCase: report-a-claim           # the use case's file name
actor: client                     # one of its actors, a role
steps:
  - step: 1                       # the use case's flow step it plays
    do: Claim.create              # the operation the step runs
    with:                         # the values the actor enters, by attribute
      incidentDate: 2026-12-03
      incidentDescription: A supply line behind the kitchen sink failed overnight.
      claimType: water
  - step: 2
    do: Claim.submit
    on: created                   # the record a step before made; or a seed record's id
  - step: 3
    do: Claim.submit              # a refusal the use case expects
    on: created
    refused: claim-submitted-once # the rule it is refused by
```

- **Without a scenario** a use case's story uses the sample data as it is (a step on a record takes a seed record in
  the step's `from` state; a create step is listed *needs a scenario*), and the use case is reported as not proven.
- The scenarios are the use cases' **test data for the Build** too: on a full stack they become the Gherkin
  scenarios' examples; on the runtime, `mde check-app` is the use-case test.

## Where it runs

- **`mde prepare`'s dry run** runs the *pages* and *api* parts (fast, no scenarios needed).
- **`mde verify`** runs all four when the application is built or prototyped (a Target past the Specs has begun);
  each part is an Evidence row, and a failing one a failed check.
- **The Prototype (Streamlined), step 4:** the stories are what the user judges the prototype by.
- **`mde audit`** reads the screenshots and the stories rather than taking its own, when they are current.
- On its own: `mde check-app [--part pages|navigation|api|stories] [--role <role>]`.

## What changes in the Method

- **UI design Target:** a scenario per use case (`specs/design/scenarios/`), written with the page set; checked by
  `mde verify` (every use case has one, each step names an operation of the use case, each value an attribute).
- **`mdex` Target, tests Feature:** the role and operation tests, and the use-case walks, are `mde check-app`'s; the
  agent's own tests cover only its code (custom operations, code rules). The `use-cases-proven` check reads the
  stories.
- **Prototype (Streamlined):** step 4 produces the stories; the user approves the prototype from them.
- **Documentation Target:** the user guide's task sections link the stories.

## Built: step 1 (tools 0.4.97)

`mde check-app [project] [--role <role>]` (`tools/src/cli/check-app/`: `AppChecker`, `RoleSessions`, `PagesCheck`):
for each role of the access control, its menu and every page on it, opened in a headless Chromium at 1366×820,
checked (no error or alert shown, no request answered 400 or more, no script error, not still loading after 15 s, the
menu entry opening its own page) and photographed whole, `evidence/check-app/screens/<role>/<page>.png`; then the
catalog's pages no role's menu offers. `evidence/check-app/report.md` and `report.json`; exit 0 when all passed. The
application is started when it isn't running, and stopped after, its data as it was. Pages are only viewed, so step 1
needs no scratch copy of the data.

First run, on req-only: 11 of 12 pages passed for 3 roles; the people manager's Employee page asked for the employee's
assignments (`GET /api/Assignment`, refused 403) for a tab the role may not see and the page didn't show: the pages read
data for a panel they leave out (a UI framework fault, reported to fix).

## Built: step 2 (tools 0.4.98)

The API part, on a scratch copy of the data (`ScratchApp`: the application started in this process on a free port,
`MDE_RUNTIME_PATHS` pointing its data and log at a temporary folder, its pages not served; the running application,
its records and the Workbench's token untouched). `ApiCheck`, from `/model` alone: each entity's list and one record,
allowed or refused (403) per role as its grants say; each change a role isn't granted, refused (403); each transition
refused from a state it doesn't leave and accepted from one it does, the record then in its `to` state; a Conditional
grant called and noted, not judged; records in states the design doesn't declare, failed by entity (states compared as
written). PostgreSQL: not run yet (the open question 1).

First runs: req-only, 40 calls as the design says. insurance, 843 for 10 roles, and 10 entities whose records hold
states the design doesn't declare (the spelling mismatch; Agent's `available`/`busy` against `Active`/`Inactive`).

## Built: step 3 (tools 0.4.99)

`ScenarioFiles` reads the scenarios; `StoriesCheck` plays each through the pages, from the design alone: the entity's
profile page (`UiDefinition.profileId`), a record chosen by its label in a list, a field by its label (the attribute's
Name), an operation's button by its name, a new record by its panel's add button, changes by Save; the new record's key
read from the address for `created`. On a scratch copy with the pages served. Each step's screenshot, and the story
in `app/docs/stories/<use-case>.md`. A use case with no outcome stated says so; nothing is made up.

First run: req-only, three trial scenarios written by the MDE session (its agent writes them), all three played to
their outcome; the people manager's new review saved and shown, on the scratch copy only.

## The order of work

1. `mde check-app --part pages` and `--part navigation`: the catalog per role, the headless browser, the screenshots,
   the scratch copy of the data (JSON: a copy of the data file; PostgreSQL: a scratch database, see the questions).
2. `--part api`: the operation-by-role and transition-by-state calls.
3. The scenario format and its check in `mde verify`; `--part stories` and the story files.
4. The Method changes above; `mde prepare` and `mde verify` running the parts; the audit reading them.

## Open questions

1. **PostgreSQL:** a scratch database per run (made and dropped), or the application's own inside a transaction
   rolled back at the end?
2. **Stories in the Workbench:** shown as their own view (the use case's page, its story beside it)?
3. **Screenshots in git:** `evidence/` is committed today; with many roles and pages the pictures add up. Keep only the
   latest run (as `evidence/tests/runs/latest`), or keep them out of git?
