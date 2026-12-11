# Framework first: an application is a thin layer on its architecture's runtime

**Decided 2026-12-09** by the product owner. This is the direction for how MDE builds applications.
It replaces the generation plan's path (`work/current/mde-generation-approach.md`: a .NET template,
then a design generator).

## The decision

**A runtime framework and an architecture are aligned.** Each architecture has one runtime framework,
generated **once**. Every application on that architecture is a thin layer on it.

| The framework provides | The AI provides |
|---|---|
| tooling: the `package.json` commands, installing the tests, the environment | the design, compiled from the requirements |
| the App Runner: start, status, stop, restart, build, verify | the UI style and the navigation, as recommendations the user approves |
| login pages | code only where the framework provides none: subclasses of its classes (Entity Classes, panels) |
| authorization, applied from `authorization.json` by a tool, with no code in the application | |
| pages by convention: profile pages for entities with compositions, dashboards, wizards ([pages by convention](../design/framework/pages-by-convention.md)) | |
| transactions, rules, refusals, business events, audit: the runtime's engine | |

**Composition replaces ABE.** ABE (Aggregate Business Entity) is removed from the Method entirely. An
entity's children are its composition relationships, and a profile page is proposed for each entity
that has compositions.

**The design, exactly as written** (decided 2026-12-11: "don't add logic of your own, use whatever agent gave you";
"make this an important rule when working in runtime"). The framework does what the design says and nothing it
doesn't: no derived names or labels, no loose matching, no fallbacks or defaults invented to cover a gap. A design that
is incomplete or inconsistent is used as written, so the gap shows, and is reported (`mde verify`, the design check the
runtime makes at start) for the agent to correct in the specs. Two corrections that set the rule: deriving "Full name"
from `fullName` (2026-12-10), and comparing a record's state to a transition's `from` while ignoring case, to cover a
design that spelled its states "Under assessment" and its data "under assessment" (2026-12-11).

**The framework is open source.** The user who takes an application away takes its code (the design
and the subclasses) and depends on the framework. There is no translation to full code.

## Why

The hr-runtime trial (2026-12-09, [build cost](../design/tools/build-cost.md#the-hr-runtime-trial))
built the HR application on the MDE runtime for $27.45:

- about half the code of the full-code build hr-dot-net2 (~$18);
- real login, and authorization tested per role;
- no correction needed.

Its cost was in what the framework did not yet provide:

- learning the runtime from its source: about $16;
- the pages, written by hand: about $7–8;
- the design JSON, written by hand: 3,505 lines.

Each phase below removes one of these costs.

## Phase 1: the framework, on the Node runtime (mdex)

The framework is `c:\mde\ws\mdex`: `@omnibuilder/runtime`, `@omnibuilder/auth`, `@omnibuilder/help` and `@omnibuilder/pages`
(the pages, in `packages/pages`; until 0.1.0 they were `c:\mde\page-framework`).

| # | Step | Done when |
|---|---|---|
| 1 | **Study mdex** where the pages discussion depends on it: hr-prototypex's pages; the runtime's model, `GET /model` and `PageServer`; how it loads relationships and cascades; its other branches (runtime 0.13.0 on `bpmn-integration`) | [pages by convention](../design/framework/pages-by-convention.md) is corrected against the code |
| 2 | **Fix the three runtime defects** the trial found: an operation reaching more than two states loses transitions; the design schema is looked for where the tools' Method does not have it; an attribute is refused when the optimistic-concurrency Feature also adds it | each has a runtime test |
| 3 | **Tooling from the framework:** a starter with the commands, the test installation and `.env`, made by `mde init --stack mde-runtime` | a new folder runs an empty application with no file written by the AI |
| 4 | **The App Runner:** `appRunner.mjs start \| status \| stop \| restart \| build \| verify`, shipped by the framework. It replaces hr-prototypex's `scripts/runtime.mjs`, and the Workbench's `AppRunService` uses it | every application has the same commands |
| 5 | **Login pages and authorization from the framework.** Authorization is applied by a tool from `authorization.json`, with no application code. The runtime serves `/__mde/session` and `/__mde/operations`, so `mde probe` can test it | an application holds no authorization code, and `mde probe` passes |
| 6 | **Composition instead of ABE:** the relationship Kind in the design; the runtime applies the compositions' cascade, authorizes a child through its parent, and reads with `?include=`. The Method drops ABE (`abe.md`, its Feature and checks) and restates `architecture/ui.md` | no ABE in the Method; the design keeps Kind |
| 7 | **Integrate page-framework:** it reads the runtime's model and the overrides, draws profile pages for entities with compositions, and offers base panels to subclass | hr-runtime's generic pages come from the framework |
| 8 | **The AI's part:** the UI style and the navigation as recommendations; code only for what the framework lacks; a one-page guide to building on the framework, instead of its source | the build prompt is short, and the agent does not read the framework's source |
| 9 | **Re-run the hr-runtime trial:** the same requirements and prompt, measured by `mde cost` | compared with $27.45 and with hr-dot-net2's ~$18 |

**Progress:**
- Step 1 done (2026-12-09): see [pages by convention, What exists today](../design/framework/pages-by-convention.md#what-exists-today).
- Step 2 done (2026-12-09): `@omnibuilder/runtime` 0.9.1 (mdex `CHANGELOG.md`), tools 0.4.47. The tests
  are written; the user runs them.
- Steps 3 to 5 done (2026-12-09): `@omnibuilder/runtime` 0.10.0, tools 0.4.48.
  - The starter, through `mde init --stack mde-runtime`.
  - The App Runner, `mdex-app`.
  - The probe's endpoints.

  Authorization was already the runtime's, from `authorization.json`, with no application code.
  Left over:
  - a record-scope rule beyond own-records-only still needs a small Authorizer class (hr-runtime's
    "an approver sees only their own requests"); a declarative read restriction would remove it;
  - the Workbench's `AppRunService` does not use the App Runner yet;
  - hr-prototypex keeps its own scripts until it is moved to the starter.

- Step 6, first part, done (2026-12-09): Method 0.6.1 keeps a design relationship's `kind`; runtime
  0.11.0 carries it into the model and cascades a parent's delete to its composition children;
  tools 0.4.49. Not done: a composition child authorized through its parent. For now the
  authorization the tools generate should grant it the parent's roles; `?include=` is still on the
  runtime's roadmap.
- Step 7, first release, done (2026-12-09): `page-framework` 0.1.0 reads the runtime and draws a
  profile page for each root, and `RuntimeApp` draws the whole application. The starter uses it
  (`@omnibuilder/runtime` 0.12.0); tools 0.4.50. What is left is in
  [pages by convention, Built](../design/framework/pages-by-convention.md#built-2026-12-09).
- The pages moved into mdex (2026-12-09): `@omnibuilder/pages` 0.2.0 (`packages/pages`), a package beside the runtime and
  not inside it, so the runtime stays server-only. The two are tested together
  (`packages/pages/test/runtime-contract.test.mjs`). The starter depends on it like the other packages (runtime
  0.12.1, tools 0.4.51). `c:\mde\page-framework` is retired; its history up to 0.1.0 is there.
- Step 6, second part, done (2026-12-09): **ABE is retired** (Method 0.7.0, runtime 0.13.0, tools
  0.4.52).
  - **Decided with the user:** no new grouping concept. A "subject folder" was proposed and dropped,
    because the capability already groups entities.
  - **The model:** capability, entity, composition.
    - An entity is under its home capability.
    - An entity with parts may have a folder named after it, holding its parts.
    - What makes a part is its composition row, not where its file sits.
  - **The diagrams:** the conceptual model shows each capability's main entities; the logical model
    is one per capability, split per main entity when large.
  - **The Feature** is Entity placement, and the overview lists `## Entities`.
  - **Old layouts read with no migration:** an ABE folder is an entity's folder, and `## ABEs`,
    `erd-<abe>.md` and an inventory's `abe` are still read.
  - **The runtime** keeps `abes` and `abeFolders`, deprecated, for one release.
  - The details are in the Method's `CHANGELOG.md` 0.7.0.

- Step 7, second release (2026-12-09): designed dashboards drawn by convention, and the application's
  UI choices in `specs/design/ui.json` (navigation per role, style, profile overrides) served at `GET /ui`
  (`@omnibuilder/pages` 0.3.0, runtime 0.13.2, tools 0.4.54). Left: wizards by convention, a design system,
  `?include=`.
- The page catalog (2026-12-09, runtime 0.13.3, pages 0.4.0, tools 0.4.55): every page and what it performs; a
  link names an entity and a function ([pages by convention](../design/framework/pages-by-convention.md#the-page-catalog)).
- **Runtime schemas and `/meta`** (2026-12-09, decided with the user; runtime 0.14.0, pages 0.5.0, tools 0.4.56,
  Method 0.7.1): an application is fully discoverable through formal runtime schemas, one per concern, served at
  `/meta` ([runtime schemas](../design/framework/runtime-schemas.md)). The UI schema is built, and pages moved to
  the UI definition. Next schemas: the data model, use cases, workflow, access control.
- Step 8 done (2026-12-09): the guide, mdex `docs/building-an-application.md`, with its example checked by
  loading it in the runtime (runtime 0.13.1, tools 0.4.53). Not done: the navigation and style
  recommendations, which wait for the rest of the pages (step 7).
- Step 9 set up (2026-12-09): `samples/hr-runtime2`, its prompt fixed in `work/build-prompt.md`. The build
  runs in a new session ([build cost](../design/tools/build-cost.md#the-hr-runtime-trial)).

**State transition table: proposed with step 2, 2026-12-09.** Every move of a state is a named
transition in the entity's table, from the requirements' state diagram:

| From | To | Action | Roles | Rules |
|---|---|---|---|---|
| Internal approval | Client approval | Approve (both internal approvals) | People Manager, Employee | … |
| Client approval | Confirmed | Agree terms | Client Approver | assignment-commitment |
| Internal approval, Client approval | Cancelled | Cancel | Project Coordinator | |

- `update` never changes the state. A design that moves the state by `update` is refused when it
  loads.
- From each row the runtime makes the action's operation, its authorization row, its button on the
  profile page (shown only where the role may run it and the record is in a `From` state) and its
  `mde probe` row. Nothing is written by hand.
- Why: in the hr-runtime trial the requirements named each move (approve, reject, cancel, agree
  terms), but the design pushed them all through `update` (`updateToConfirmed`, …). That cost the
  agent a runtime defect to find and work round, and it hides the business actions from the pages
  and the authorization. The runtime now handles `update` to any number of states (step 2's fix);
  the table makes that case not arise.

The order matters:

- steps 3–5 are small, and they remove work every build repeats;
- step 6 comes before step 7;
- step 8 needs steps 3–7.

## Phase 2: other architectures

For each further architecture (.NET first), its runtime framework is generated once, to the same
contract:

- the design format;
- authorization from the tool;
- composition;
- the App Runner's commands;
- the page conventions.

The test of each is the same trial: the same requirements and prompt, compared with the Node runtime
and with hr-dot-net2.

## Not decided

- [Pages by convention](../design/framework/pages-by-convention.md#open-decisions): the default design
  system, where the navigation and the overrides live, and whether the profile page replaces separate
  list and detail pages.
- The fate of the Method's full-stack Strategies and stacks (`dotnet10`, `nest-carbon`) until phase 2
  gives their architectures a runtime.
