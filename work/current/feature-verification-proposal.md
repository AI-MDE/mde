# Feature-based verification — proposal for review

Status: **proposal**, 2026-10-16. Nothing is changed yet. Decisions to take are at the end.

## Why

A Feature says what an application must do and, in its `## Verify` section, how to tell. `mde verify` then checks it, but with its own code: each Evidence row is measured by a hand-written module in `tools/src/cli` (`verify.mjs`, `schema-check`, `ui-check`, `source-checks`, `requirements-check`, …, about 6,000 lines). The rule exists twice, once in the Feature and once in the tools, and the two drift:

- A Feature check that no code measures stays a question the agent answers, and nothing reports it. Example: the `db:create` login check added in Method 0.3.121 is in the catalogue and in the agent's checklist, but `mde verify` doesn't check it.
- An Evidence row a Target defines shows "missing / Not run" until someone writes code for it.
- `spec-source-checks.test.js` checks one direction only: every row the tools write is defined in the Method. Nothing checks the reverse.

How we got here:

| When | What |
|---|---|
| 0.9 (`/mde/dev/.mde`, to Sept 2026) | Checks were `check` blocks in the Features, in a small rule language, run by one engine (`.mde/verification/`, about 5,700 lines). No double code. But the rules were mostly regular expressions over source files (`$s.serviceFile.content NOT MATCHES "(\.(query|execute)…"`), brittle across stacks, and one bad pattern crashed a whole run (0.9.12: "The verifier stops crashing and stops lying"). |
| 0.3.0 (2026-10-01) | `mde verify` restarted as a plain runner: the app's `mde:build` and `mde:test`, diagrams current. The Evidence area was added the same day. |
| 0.3.26 to 0.3.152 (2026-10-02 to 10-10) | Check modules added one by one to fill the Evidence rows: schema, UI, then source checks Target by Target. |
| 0.3.154 (2026-10-11) | The rows' titles and wording moved into each Target's `## Evidence` table; the measuring stayed in code. |

This proposal returns to 0.9's principle, **the Feature is the only place a rule is written**, without its weakness, rules that pattern-match source code.

## Principles

1. **One source.** A Feature's Verify item carries its own proof, and says which Target it belongs to and so when it is checked. The tools hold an engine and the facts it reads, never a rule.
2. **Machine checks use neutral facts only.** A check may read what is the same on every stack: the Specs, the runs, the running app, the database, test and lint reports, contract files. Features are not stack-specific, and their checks must not be either.
3. **What needs understanding of the code is Ask or Audit.** If an honest machine check would have to read source, it is the agent's judgment while working, and the Audit's afterwards. No source-pattern rules.
4. **The app enforces structure with its own tools, set up before the code.** Lint, like tests, is written by the app agent in the stack's own tool, tagged to the Feature checks it proves, and reported in a standard format MDE reads the same way on every stack.

## Proof routes

Every Verify item names exactly one way it is proved:

| Route | Proved by | For |
|---|---|---|
| **check** | Gherkin-like steps in the Feature, each defined once in the Method's step vocabulary, run by the engine over neutral facts (a short JavaScript block when no step fits) | Facts about the Specs, the runs, the database, and the reports: every entity has a Display label; every migration is applied; the seed loaded every entity in scope |
| **test** | A passing app test tagged `@feature:<feature>/<check>` (exists today) | Behaviour: start creates the database; a refusal keeps the input |
| **lint** | A clean `mde:lint` run, with a lint rule tagged to the check | Code structure the stack's linter can enforce: layering, forbidden APIs, no secrets in source, the `// MDE` trace header |
| **ask** | The agent's judgment, recorded with its reasons; the Audit asks it again | Judgment: the page set fits the role; messages are useful; anything a machine can't check honestly |

A Verify item with no route is **unproved**, and `mde verify` lists it. Closing that list is how the Method gets fully covered.

## In a Feature

A Feature has many Verify items, and each one carries two things of its own:

- **Its Target: when it is checked.** A Feature often impacts several Targets (`impacts: [persistence, persistence-design]`), and its checks belong to different moments: a design check when the design is done, a runtime check once the app starts. The item names its Target, and the Target's stage says when it is due. Today a prose item goes to every Target the Feature impacts, and only a fenced `check` block can say `target=`; the item, not the Feature, should decide.
- **Its route: how it is proved**, one of check, test, lint, ask.

Both sit in a short tag after the item's id, then the question the agent reads, then the steps when the route is check:

````markdown
## Verify

- `fresh-clone-starts` [persistence · check] From a fresh clone with no database, does `mde:start` create the database, migrate, seed, and start, with no manual step?
  ```check
  Given the application has a database
  Then mde:start passed
  And the configured database exists
  And every migration is applied
  And every entity in scope has seed rows
  ```
- `migrations-designed` [persistence-design · ask] Is every schema change planned as a migration, never left to auto-synchronization?
- `display-label` [business-requirements · check] Does every entity name the attribute people recognize a record by?
  ```check
  Every `entity` must have at least one attribute declared as `display-label`
  ```
- `refusal-keeps-input` [web-ui · test] After a refusal, are the entered details still there?
- `service-no-data-access` [server · lint] Do services leave data access to repositories?
- `page-set-fits-roles` [ui-design · ask] Does each role's landing page show its Critical Success Factors?
````

- **The Target must be one the Feature impacts.** It may be left out only when the Feature impacts exactly one Target. `compile-targets` refuses an item whose Target the Feature doesn't impact, or whose Target is ambiguous.
- **The route is required.** An item without one compiles as **unproved**, and `mde verify` lists it.
- **An item is compiled into its own Target only**, never fanned out to every Target the Feature impacts. A check is then due once, at its Target's stage, and graded once.
- The Target says *when* a check is due; its `Given` step says *whether it applies to this app* (today's leading "With a database: …").
- `compile-targets` lifts the items, tags, and blocks into the catalogue, so the engine reads one file.
- The agent's copy of a Target shows each question with its route, not the steps: the agent working on the app needs to know *how* a check is proved, not to read its code.

## The facts

Read by the tools, the same on every stack. Most of the parsing exists today (`design-model`, `entity-files`, `authorization`, `scenarios`, the log and seed readers):

- `specs`: entities, attributes, Display labels, relationships, use cases and their operations, roles, pages, Authorization, glossary.
- `run`: the result and log of each role script: `mde:install`, `mde:build`, `mde:test`, `mde:start`, `mde:health`, `mde:lint`.
- `app`: the running app's health response and URL, answering under its base path.
- `db`: whether the database exists; its tables, columns, and constraints from SQL's standard catalog; `migrate.log`.
- `seed`: what the last seed loaded, per entity (`seed.json`).
- `tests`: test reports and their `@feature` tags.
- `lint`: the SARIF report, its results, rule tags, and suppressions.
- `files`: contract files: `.env.example` keys, `data/accounts.md`, diagrams current, the Evidence files.

No fact reads source code.

## The engine

- **Readable is the requirement.** People review Features and read failures, whoever wrote the check. So a check is written **Gherkin-like**: plain steps in the Method's own words, which read as the rule itself.
  - `Given …` states when the check applies (`Given the application has a database`, `Given the application has a user interface`), replacing today's leading "With a database:" prose. A check whose Given does not hold is **not applicable**, not passed.
  - `Then …` and `And …` state what must be true. A Specs constraint reads best as a **must-sentence over the Meta-model**: ``Every `entity` must have at least one attribute declared as `display-label` ``. Each step is one claim, and fails with a message naming what failed: "Employee has no attribute declared as `display-label`".
  - **Backticked words are Meta-model terms**, never free text: `entity` is the concept, `display-label` a declaration the Meta-model names on it. `compile-targets` checks each one against the Meta-model, so a check can't refer to a concept or declaration that doesn't exist, and renaming a term in the Meta-model shows every check that uses it.
  - No `When`: `mde verify` does not act, it reads what the runs already did (`Then mde:start passed`). The app's own tests are where things are done.
- **The step vocabulary.** Each step phrase is defined once, as a small JavaScript function over the facts, with `{placeholders}` for what varies (`every {thing} has a {attribute}`). The vocabulary lives **in the Method** (`method/verification/steps.mjs`), beside the Features that use it, and grows as the Features need it. A step is vocabulary, not a rule: "every `entity` must have at least one attribute declared as `display-label`" is the rule, and it is written once, in the Feature. Because the backticked words are Meta-model terms, one definition serves every concept and declaration of that shape. A definition returns the failures, each a plain sentence; none means the step holds:
  ```js
  step('Every `{concept}` must have at least one {part} declared as `{declaration}`', ({ specs }, concept, part, declaration) =>
    specs.all(concept).filter((c) => !c.parts(part).some((p) => p.declares(declaration)))
      .map((c) => `${c.name} has no ${part} declared as \`${declaration}\``));
  ```
  The same sentence then checks any other concept and declaration of that shape, with no new code.
- **The Meta-model names what checks refer to.** A must-sentence can only name a declaration the Meta-model defines. Today some exist only as prose: the Display label is a `**Display label:** …` line described in [entity.md](../../method/metamodel/requirements/model/entity.md), with no term a check could name. Moving to these checks means the Meta-model gives each such declaration its term (`display-label` on `entity`), which also helps the parsers and the Workbench.
- **JavaScript as the escape hatch.** When no step says what a check needs and a new step would be used only once, the check may be a `check js` block over the same facts. It stays short and reads top to bottom, with a plain message on every assertion. More than about ten lines, or loops within loops, means the check wants a judgment: it becomes ask.
- **Unknown steps fail at compile time.** `compile-targets` resolves every step against the vocabulary and refuses a Feature with a step it can't match, so a typo never turns into a silent pass.
- **Facts in the Method's terms.** Steps and snippets see entities, use cases, roles, pages, runs, the database, and the reports, never file paths or parse trees.
- **Sandboxed.** Step definitions and snippets run in a `node:vm` context with only the facts (`specs`, `run`, `app`, `db`, `seed`, `tests`, `lint`, `files`) and the helpers: no `require`, no file system, no network, a time limit. A check is a pure function of the facts.
- **Failures stay contained.** A step or snippet that throws fails that one check, naming its Feature and line. The run continues.
- **The Method tests its own checks.** Every step definition, and every check that uses it, runs against fixture apps, one that passes and one that fails, in the Method's acceptance (`npm run test:method`).

The risk to watch is 0.9's: a vocabulary that grows into a language of its own. The guard is that a step is a sentence about the Method's concepts, never an operator (no `MATCHES`, no `IS NOT`, no `WHERE`); anything that needs combining logic belongs in a step definition or becomes ask.

## Lint: set up before the code

Lint is part of the app's tooling and is in place **before code generation**, so the code is written against it rather than checked after:

1. **When the stack is set up** (the dev-setup step, alongside `mde:install`), the app agent writes the linter configuration for the stack's own tool: ESLint `no-restricted-imports` or `dependency-cruiser` for TypeScript, `import-linter` for Python, ArchUnit for Java, Roslyn analyzers or NetArchTest for .NET.
2. **The configuration comes from the Features in scope.** Every Verify item routed to lint gets at least one lint rule, tagged with its check id (`mde: service-no-data-access`). An item no rule covers falls back to ask, and says so.
3. **`mde:lint` is a role script**, like `mde:test`, with the same contract on every stack: it runs the linter and writes `evidence/tests/lint.sarif`. SARIF is the standard output for static analysis, so MDE reads every stack's lint the same way.
4. **The agent runs lint as it generates**, alongside `mde verify --current`, and fixes what it reports. Code that breaks a layering rule is caught when written, not at the end.
5. **`mde verify`** reads the SARIF: a check routed to lint passes when its tagged rules report nothing, and fails with the file and line otherwise.

Two guards, because the same agent writes the code and the lint configuration:

- **The Audit reads the configuration, not just the run**: a rule tagged for each lint-routed check exists, and it is an error, not a warning or switched off.
- **Suppressions are shown.** SARIF records suppressed results; the Evidence shows "passed, 3 suppressed", with where, instead of a clean pass.

The Method does not ship lint configurations per stack. Each app's agent writes its own, as it writes its tests.

## In the Evidence

Each item shows how it was proved: **machine** (check), **test**, **lint**, or **judged** (ask, with the agent's reasons), or **unproved**. Judged items never look like machine results. The rows a Target's `## Evidence` table defines stay; the engine fills them from the Features' checks instead of from modules.

## What moves where

| Today | Becomes |
|---|---|
| Spec checks in `requirements-check`, `design-model`, `features-check`, `terms-check` | `check` steps in the Features; the parsing stays as the `specs` facts |
| `schema-check` (Specs against the database) | Checks over `specs` and `db` |
| Run, migrate, seed, diagram checks in `verify.mjs` | Checks over `run`, `db`, `seed`, `files` |
| `ui-check` | Checks over `specs.pages`, and tests for what pages do |
| `source-checks` (24 KB of source scanning) | Lint for what a linter can enforce, ask or Audit for the rest; the module is deleted |
| `verify.mjs` | The engine, the role-script runner, and the Evidence writer |

## Plan

1. **Coverage first.** Tag every Verify item with its Target and its route (check, test, lint, ask, or none), and compile each into its own Target only. `mde verify` lists the unproved ones. This shows the real gap before anything moves.
2. **The engine and the facts**, from the existing parsers, the step vocabulary for those checks, sandboxing, and the fixture tests.
3. **One Target end to end: persistence.** Its checks become steps (fresh clone starts, migrations applied, seed covers entities, the `db:create` login). The old code for it is deleted once the steps give the same results on HR-prototype and the fixtures.
4. **Lint in dev-setup and the runtime scripts**: `mde:lint`, SARIF, tagging, the Audit's configuration check.
5. **The other Targets, one at a time**, each ending with its module deleted.

During the move, each Evidence item says which path produced it, old module or Feature check, so nothing is counted twice.

## Increment 1: no hard-coded verification

The first objective of the [application model](application-model-proposal.md) direction, done with the fewest changes: `specs/design/` stays where it is and keeps its name; the requirements stay Markdown. What changes is that the design holds, in JSON, everything verification needs, and every check is written in its Feature.

Today: 19 Targets, 56 Evidence rows, 89 Feature checks. Every row is measured by hand-written code in `tools/src/cli`.

**Done when:** no rule is left in the tools. `mde verify` runs the role scripts, loads the facts, runs the Features' checks, and writes the Evidence. Every Evidence item comes from a Feature check (steps, JS, test, lint, or ask), and the unproved items are listed.

### Steps

1. **The design in JSON (Method).** Extend what already exists rather than add files. HR-prototype already has `catalog.json`, `authorization.json`, and one `design.json` per capability. Each capability's `design.json` grows to hold its concrete design:
   - entities: storage name, columns and types, keys, indexes, constraints, Display label realization, states and transitions;
   - operations: inputs, outputs, locks, the rules enforced and where;
   - use cases: the operations each invokes, and its actors (from which the grants come);
   - pages: realized from the page set, with their fields, actions, and labels.

   A published JSON Schema for it, in the Meta-model. The entity design Markdown stays for now, for prose reasons only. The application-design Target asks for the JSON; the app agent writes it, and `mde update-app` says so to existing apps.
2. **Every Verify item gets its Target and route (Method).** The `[target · route]` tag on all 89 checks; `compile-targets` places each in its own Target only, and carries the route and the steps into the catalogue.
3. **The engine (tools).** Fact loading: the requirements (the existing parsers), the design JSON, the run logs and reports, the database catalog, the test reports, the contract files. Then the Gherkin step runner and the step vocabulary (`method/verification/steps.mjs`), the sandboxed `check js` fallback, the recording of ask and audit answers, and the unproved list. `mde verify` runs the new checks **beside** the old modules, and each Evidence item names which produced it.
4. **A pilot Target, end to end.** Recommended: **application-design** (rows `design`, `features`, `use-cases`) with **persistence `schema`**. They read the design JSON, so they prove the design-as-facts idea, and `schema` adds the database as a neutral fact. Done when the steps give the same results as the old code on HR-prototype and a fixture app, and the old code for those rows is deleted.
5. **The other Targets, one at a time**, each ending with its module deleted. The parsers stay as fact readers; the check logic goes.

### Progress (2026-10-16, branch `design-json` in MDE and in HR-prototype)

- **Step 1 done:** the complete design in JSON (Method 0.3.122, tools 0.3.191). HR-prototype's three capability designs regenerated: 5 entities, 11 operations, 5 use cases, 14 pages; the Design and Schema checks pass.
- **Step 2 done:** Verify items carry `[target · route]`; `compile-targets` places each in its own Target and carries route and steps into the catalogue (Method 0.3.123).
- **Step 3 done, first cut:** the facts (`check-facts.mjs`), the engine (`feature-checks.mjs`), the step vocabulary (`method/verification/steps.mjs`), `mde check`, and `mde verify` running them as the `feature-checks` row (tools 0.3.192). The seven `complete-design-json` Checks are written as steps: all pass on HR-prototype, and each fails, naming the fault, when its fault is planted in a copy.
- **Step 4 done:** the Design, Features, Use cases, and Schema rows are measured by Checks written as steps (Method 0.3.124, tools 0.3.193): 9 Checks in four Features. On HR-prototype and five planted faults, old modules and checks agreed on all four rows; then `schema-check.mjs`, `checkDesign`, `analyzeDesign`, `analyzeFeatures`, `checkFeatures`, and `checkUseCases` were deleted, and their tests ported to run through the engine. Lost: the old Design check's two advisory warnings, and the promises count beside the Features row. The invocation convention (source markers) moved to lint. The tools' suite: 474 of 475 pass; the one failure is a timing test of AI Assist that passes on its own.
- **Step 5 done** (Method 0.3.125, tools 0.3.194): every Check has a route (104: 62 check, 12 lint, 7 test, 23 ask; none unproved), and every Evidence row takes its result from the Checks that measure it. Deleted: requirements-check, architecture-check, okf-check, source-checks, reuse-check, ui-check, check-report, and the row logic in verify.mjs. Each batch was compared with the old code on HR-prototype and planted faults before the old code went: 120 of 120 Specs rows, 88 of 88 run rows. What read source is now the application's linter's (SARIF, rules tagged `mde:<check>`); what needs judgment is recorded in `evidence/checks/answers.json`.
- **Left in the tools, as presentation or measurement:** the per-Target audit items (one per audit report, a varying set the rows cannot name), the suite reports, the diagrams summary, and the coverage's scan of the frontend for runtime calls (whether a page reads the real API).
- **What applications need to do:** declare `mde:lint` with rules tagged per Check, and record the `ask` judgments; until then those rows are missing, which keeps the verdict from passing. On HR-prototype: 104 Checks, 39 passed, 5 partial, 47 missing (mostly ask and lint), 10 failed (the gaps the old rows also reported).

### To settle before step 1

- **Granularity:** extend each capability's `design.json` (recommended, the smallest change), or one JSON file per entity.
- **The pilot:** application-design with `schema` (recommended), or a smaller first step such as ui-design (`page-set`, `navigation-diagram`).
- **Side by side:** how long old and new run together. Recommended: per Target, until its results match, then the old code goes.

## Decisions

1. ~~**The rule language, or JS only?**~~ Decided 2026-10-16: **Gherkin-like steps, JavaScript underneath.** Checks are written as `Given` / `Then` / `And` steps in the Method's words, because readable is the requirement; each step is defined once in JavaScript in the Method's step vocabulary; a short `check js` block is the escape hatch (see The engine).
2. **Is lint required, or a route an app may take?** Recommended: required on any stack with source code (not `mde-runtime`). Lint-routed checks otherwise fall back to ask and lose their machine proof.
3. **Do unproved items block?** Recommended: reported, not blocking, until the coverage step has closed the gap Target by Target; then blocking for new Features.
4. **Where proof routes are written:** inline under each Verify item, as above, or a separate `## Proof` section the agent's copy can drop entirely. Recommended: inline, so a question and its proof can't drift apart.
