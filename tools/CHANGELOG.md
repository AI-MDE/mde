# MDE Tools Changelog

Changes to the `mde` CLI and the Workbench, newest first. The version is in `package.json`; the Method has its own version and changelog in `method/`.

2026-12-11 — 0.4.112 — **The development policy, as OWF's** ([AGENTS.md](../AGENTS.md)): with every change, its tests, [features.yml](features.yml) and [rules.yml](rules.yml), checked by `src/workbench/test/catalog.test.js` (runtime 0.27.9's `Catalog`). Tests for design-coverage, and for the request guard's local link, tagged with their rules.

2026-12-11 — 0.4.111 — **check-app checks every enum's stored values** (`values`): a record holding a value its attribute doesn't declare (a placeholder, a word where a code is declared, data written before the values were) fails, as a stray state did.

2026-12-11 — 0.4.110 — **A refused request says where it came from.** The Workbench logs each refusal with its address and its Sec-Fetch-Site, Sec-Fetch-Dest, Origin and Referer, and the page says which site it came from and to open the Workbench from its own address.

2026-12-11 — 0.4.109 — **A link from a local page opens the Workbench.** Following a link sends no Origin, so the request guard refused one from the application (127.0.0.1, another site to the browser than localhost) as cross-site ("Refused (cross-site)"). A request without Origin is now judged by its Referer's origin: a local page passes, as its requests did; another site's link or image stays refused.

2026-12-11 — 0.4.108 — **`design-coverage` finds reversed relationships and flat trees** (Method 0.7.27): two entities each referencing the other with a column of its own (one is the other's reverse view, with a column the source never had), and a parent kept as a number (`parentOrganizationId`) rather than a reference to the entity itself. The framework drew such an entity as a tree from its first self-reference, a reversed one whose column is always empty, so every record showed as a root.

2026-12-11 — 0.4.107 — **`mde verify` reports `design-coverage` and `prepared`** (Method 0.7.26). `design-coverage` (design-coverage.ts): the entities no role may read (no use case invokes them, so their pages are hidden and their API closed), those no menu of a role that reads them leads to, and the pages on a menu the framework draws nothing for. `prepared`: once a Target past the Specs has begun, `mde prepare` has passed.

2026-12-11 — 0.4.106 — **`mde prepare` moves an application off a port browsers refuse** (runtime 0.27.4): its port step moves `MDE_RUNTIME_PORT` from a blocked port (4045 …) to the next free one, and never moves an application onto one.

2026-12-11 — 0.4.105 — **`mde authorization` lists every entity.** An entity no use case invokes (a reference table a reverse-engineered model brings) was left out of `authorization.json`, and the runtime refused to start ("names no grants for …, which would be open to every role"). Every entity and each of its operations is now written; one no use case invokes is listed with no roles, so nobody may run it.

2026-12-11 — 0.4.104 — **The Workbench reads the application's port each time** (runtime 0.27.3): the App view's status, its Server/APIs/Meta panels and the runtime proxy read the project's `.env` (`MDE_RUNTIME_URL`, else `MDE_RUNTIME_PORT`) on each use (`RuntimeAddress`), where they kept the value read when the project opened: a port set later (by the agent or `mde prepare`) was ignored and the default 3092 shown, with another application's details.

2026-12-11 — 0.4.103 — **check-app: a story finds a record as people see it; a transition from an undeclared state fails.** A story's record is matched against its row's cells read one after another, editable cells by what they hold, so a label of two attributes ("Ava Chen") and a role in an editable grid are found. The API check fails a transition whose `from` is not a declared state ("Planned, Active" written as one state: the runtime never offers it), where it used to note "no record to try it on".

2026-12-11 — 0.4.102 — **The notes folder is `mde.json`'s** (Method 0.7.25): the Workbench's annotations read and write the folder `mde.json` names (`notes`; left out, `<work>/notes`), as the agent and the running application do; `workbench.json`'s `Application.specs.notes`, which only the Workbench knew, is no longer read. `mde init` writes `"notes": "./work/notes"`.

2026-12-11 — 0.4.101 — **Workbench annotations go to the AI agent, and its answer comes back** (Ralph). Each open annotation in the Details panel has ➤ *Send to the agent*, and the page's open ones together *Send the N open ones*: a prompt naming them (their id, note, page, element or text, screenshot) is copied, to paste into the agent working in the project's folder, the hand-off by copy and paste. It asks the agent to make each change, then mark it done in `work/notes/page-annotations.jsonl` with `destination` and its `answer` (the Method's Annotation), and the answer then shows under the annotation. MCP, the other hand-off, is still to build.

2026-12-11 — 0.4.100 — `mde check-app`'s screenshots end where the page's content does (`Screenshot`): the menu panel is as tall as the window, so a full-page shot kept the empty window below the content; each shot, of a page or a story's step, is now cropped at the lowest thing the page draws, with a 24 px margin, the menu beside it kept.

2026-12-11 — 0.4.99 — **`mde check-app`, step 3: a story per use case** ([spec](../specs/design/tools/check-app.md)). Each use case's scenario (`specs/design/scenarios/<use-case>.md`: its actor, then a table of steps: the operation, the record by its label or `created`, the values entered, a refusal expected) is played through the pages as its actor, in a headless browser, on a scratch copy of the data with its pages served: the entity's profile page, the record chosen in its list, the fields filled by their labels, Save, an operation's button by its name. Each step's screenshot, and the story, `app/docs/stories/<use-case>.md`: the use case's own words per step, what the actor did, the picture, the outcome. A step the pages can't do stops the story there; a use case with no scenario is listed. First run: req-only's three use cases, played from three trial scenarios, all to their outcome.

2026-12-11 — 0.4.98 — **`mde check-app`, step 2: the API, as the design says** ([spec](../specs/design/tools/check-app.md)). On a scratch copy of the data (the application started in-process on a free port, its data and log copied aside, its pages not served; JSON only for now), for each role and entity: the list and a record read, allowed or refused (403) as the grants say; every change a role isn't granted refused (403); each transition refused from a state it doesn't leave and accepted from one it does, the record then in its `to` state; and records in states the design doesn't declare (spelled differently, case included) failed by entity. First runs: req-only 40 calls as the design says; insurance 843 calls for 10 roles, and 10 entities whose records hold states the design doesn't declare (`draft` for `Draft`; Agent's `available`/`busy` for `Active`/`Inactive`). The summary names each part.

2026-12-11 — 0.4.97 — **`mde check-app`, step 1: every page, for every role** ([spec](../specs/design/tools/check-app.md)). For each role of the access control, its menu and every page on it are opened in a headless browser (Playwright), checked (no error shown, no failed request, no script error, finished loading, the menu entry opening its own page) and photographed, `evidence/check-app/screens/<role>/<page>.png`; the catalog's pages on no menu are listed. Report: `evidence/check-app/report.md`. The application is started if it isn't, and stopped after. `--role <role>` checks one. Next: the API part, then the use-case stories.

2026-12-11 — 0.4.96 — Two Workbench and `mde init` fixes (Method 0.7.17):

- **Writing an annotation opens the right panel** (Ralph). The annotation editor is in the Details panel: when that panel was collapsed, clicking an element to annotate opened an editor nobody could see. A core command, `core.showDetails` (`core/CoreCommand.js`, registered by `layout-controls.js`), opens the panel on its Details tab; the annotations component runs it whenever its editor opens, without importing the layout.
- **The architecture `mde init` writes links its documents** (Ralph: "specs architecture docs should refer to the proper doc"): the architecture preset and the stack in the application's own Method copy, and the framework's guide (the stack's `guide`), with `stack:` in the front matter. `mde verify` and `mde prepare` read a linked stack name too.

2026-12-11 — 0.4.95 — **Fix: a full `mde verify` on a prototype or build whose later Targets haven't begun ran the build** (the insurance run: requirements done, UI design and prototype delayed; verify reported the project partial because "the mdex-app command is unavailable"). A full run now needs the build, lint and tests only once a Target past the Specs (from the skeleton on) has begun: completed or in progress in `work/targets.json`. 0.4.90 covered only Goals whose Targets are all Specs.

2026-12-11 — 0.4.94 — **`mde init` ends simply** (Ralph: "should change folder for me, prompt me to launch the Workbench, show me what to tell the agent after"):

- what was made in four lines: the folder and its file count, the Goal (with its result), the architecture, stack and Strategy, git;
- **Next:** the one `cd` to make (no program can change its terminal's folder), then what to say to the agent, `mde go` (or `mde proceed` to approve each step);
- **"Open the Workbench now? [Y/n]"**: yes opens the new application in the Workbench already running on its port (3091, or `MDE_WORKBENCH_PORT`), or starts one there, and opens it in the browser; no prints the command for later. `--non-interactive` asks nothing.
- The old "Next" lines (`/proceed <your goal>`, slash commands retired) are gone, and the long list of created files.

2026-12-11 — 0.4.93 — **One file per page** (Method 0.7.16, runtime 0.27.0): `mde verify`'s and `mde prepare`'s design check covers `specs/design/pages/` with `ui.json`; `mde pages` says where a page is declared; the Workbench's App view names the page's file where its layout is saved.

2026-12-11 — 0.4.92 — **The design is checked as the runtime will judge it** (the `req-only` prototype: a Design Goal had "verified" a `ui.json` the runtime refused, and `mde prepare` passed its design step, then failed its dry run with only "did not become healthy").

- `RuntimeDesign` (`runtime-design.ts`): the capability designs (`loadModel`), `ui.json` (`UiDefinition`, against `ui.schema.json`) and `authorization.json` (its runtime schema), each problem naming its file, as the runtime checks them when it starts.
- **`mde verify`** reports it as the `runtime-design` check on the MDE runtime's stacks whenever there is a design, during a Design Goal too; a problem fails the run.
- **`mde prepare`** stops at its design step with the problems listed, before installing or starting anything.
- With runtime 0.26.1, a dry run that doesn't come up quotes the application's own startup error.

2026-12-10 — 0.4.91 — **Open folder… browses the folders** ([spec](../specs/design/workbench/project-switcher.md)). The project switcher's *Open folder…* and *New folder…* list the folders below the path field, starting beside the current project (or at the access root): a click goes into one and fills the path, `⬑ ..` goes up, the drives are offered on Windows, and MDE projects are marked ◆. `GET /picker/folders` (`FolderBrowser`), never above the configuration's access root. The spec also records where *From GitHub…* clones (`<accessRoot>/github/…` or `~/.mdex/clones/…`) and that opening it again from GitHub is its refresh.

2026-12-10 — 0.4.90 — **Fix: a full `mde verify` on a requirements or design Goal ran the build and the tests** (the `req-only` audit: "the project lacks out-of-scope build/test scripts", so it failed). When every Target the Goal's result keeps is a Specs Target (before the skeleton), a full run skips the build, lint and tests, as `--current` already did.

2026-12-10 — 0.4.89 — `mde init` first says which `mde` it is and where it runs from: `mde 0.4.89, method 0.7.14 (<install folder>)`, then `running <the file run>` (resolved through links: a global install, a checkout, or npx's cache), so a stale or unexpected one shows before anything is written.

2026-12-10 — 0.4.88 — **`mde init`'s questions, as reviewed** (Method 0.7.14):

- the suggested Goals no longer carry the application's name ("1. Requirements only: Write the business requirements.", "2. Design only: Design a new application from its approved requirements.", …);
- "For the goal '…'" before the Strategy question, and the Strategies by name: **Streamlined** (id `prototype`) and Guided;
- the architectures: **1. `mdex-application` (recommended)**, the application on the MDE runtime, which then offers only its stacks (`mde-runtime`, recommended, or `mde-runtime-postgres`); **2. `multi-layered`**, *Multi-layered Architecture, with custom options*, on any stack.

2026-12-10 — 0.4.87 — `mde init` names each suggested Goal by its result: **1. Requirements only** (the default), 2. Design only, 3. Prototype, 4. Build, 5. Extend, each followed by the Goal it writes.

2026-12-10 — 0.4.86 — **The CLI carries its framework:** `npm run publish:all` publishes `@omnibuilder/mde` with built copies of `@omnibuilder/runtime` and `@omnibuilder/pages` inside it (`bundleDependencies`, with auth, help and pg), so `npx @omnibuilder/mde init` fetches nothing else and doesn't wait on their own staged releases. It does this in a staging copy (the framework packed and installed into the unpacked CLI), so `tools/package.json` keeps naming them by path and is never edited; `scripts/package-deps.mjs` (0.4.85's swap) is gone. An application still gets runtime and pages from npm.

2026-12-10 — 0.4.85 — **Fix: the published CLI named its framework by path.** 0.4.84 went to npm with `@omnibuilder/runtime` and `@omnibuilder/pages` as `file:../../mdex/packages/…`, so `npx @omnibuilder/mde init` failed (*Cannot find package '@omnibuilder/runtime'*): npm reads the dependencies for the registry before `prepack`, where the swap to versions ran. `npm run publish:all` now swaps them before npm starts, checks each `@omnibuilder` version it names is on npm, and puts the paths back after; `prepack` only builds. Publish the CLI with the script, never a bare `npm publish`.

2026-12-10 — 0.4.84 — **`npm run publish:all`** (`scripts/publish-all.mjs`): publishes the framework packages (auth, help, runtime, pages) then the CLI, in that order; skips a version already on npm; sets aside files git doesn't track under a package's `src/` while packing (so work in progress, such as an unfinished module, neither breaks the build nor ships); stops at the first failure. `--dry-run` shows what each would publish; `--otp <code>` for an account with two-factor publishing.

2026-12-10 — 0.4.83 — **`npx @omnibuilder/mde init <name>`** (Method 0.7.13).

- **The CLI is `@omnibuilder/mde`** (was `@ai-mde/mde`), and the framework packages it uses and new applications depend on are `@omnibuilder/runtime` and `@omnibuilder/pages` (with `@omnibuilder/auth` and `@omnibuilder/help`). Nothing is published yet: [the release guide](../docs/developer/README.md#the-framework-packages-come-first) says the order, framework first, then the CLI.
- **Packing the CLI names its framework by version:** while developing it names them by path (`file:../../mdex/packages/…`); its `prepack` swaps each for the version that package has (`scripts/package-deps.mjs publish`) and its `postpack` puts the paths back, so the tarball installs from npm.
- `docs/installation.md` gives the `npx` start; the release guide, the order and the swap.
- A local checkout keeps working without an `npm install`: `node_modules/@omnibuilder/*` were linked beside the old `@ai-mde/*` ones; a fresh `npm install` makes them for good.

2026-12-10 — 0.4.82 — **The Goal's result decides its Targets** (Method 0.7.12; [spec](../specs/design/method/goals-and-strategy.md)).

- **`mde init` writes a Requirements Goal by default:** `result: requirements` and "Write the … business requirements.", with `work/targets.json` holding only `business-requirements`. Its suggested Goals are one per result (requirements, design, prototype, build, extend); a custom Goal gets no result, for the agent to propose (`suggestedGoalResults`, `goalResult` in `app-scaffold.mjs`; the Workbench's setup wizard gets the same).
- **The outline takes the Goal's Targets from its result** (`method/targets/results.json`), else the Strategy as before (`readResults`, `resultTargets` in `evidence-outline.mjs`). A Target the result doesn't take is shown "not part of a requirements Goal" and never checked, so `mde verify --current` on a requirements Goal runs no build or tests. `mde verify` names the Goal's result in its "For:" line.

2026-12-10 — 0.4.81 — **The Share component's Workbench side** (Method 0.7.11; runtime 0.24.0, UI framework 0.25.0; [spec](../specs/design/framework/share-component.md)).

- **The anchoring is the UI framework's:** how a note's element is described and found again (its id, then its `data-testid`, then its DOM path) is `@ai-mde/pages/anchor`, served at `/annotation-anchor.mjs`; `annotation-core.mjs`'s `describeTarget` and `resolveTarget` delegate to it (a saved `selector` still finds its element).
- **Page annotations are read again before each change** (`PageAnnotationsService`): the running application appends a note sent to the agent to `work/notes/page-annotations.jsonl`, and the agent edits the file; neither is overwritten by the Workbench's next save. An annotation may carry `from` (sent from the application) and `answer` (the agent's, back to the person as a reply).

2026-12-10 — 0.4.80 — **The PostgreSQL stack** (Method 0.7.9; runtime 0.22.0).

- **`mde prepare`:**
  - prepares `mde-runtime` (JSON files) and `mde-runtime-postgres`, and writes `MDE_PERSISTENCE` from the stack;
  - on PostgreSQL, it asks for the database's settings (only the user can give them), creates the database when missing, and makes MDX's own tables;
  - the smoke step runs the skeleton on the project's persistence: on PostgreSQL in a scratch database, dropped after;
  - the dry run waits for the migrations (skipped, saying so, until `app/migrations/*.sql` exist), and empties the tables after when they were empty before;
  - the steps' order is now env, persistence, then smoke.
- **`mde init` and the setup wizard:** an architecture naming several stacks (`stacks:`) offers only those, the first the default. `mdex-runtime` offers the two. On `mde-runtime-postgres`, `.env.example` gains `MDE_PERSISTENCE=postgres` and a `DATABASE_URL` to fill in.
- **`mde prepare`'s last line** says which step was left for later, instead of failing on a step not run.

2026-12-10 — 0.4.79 — **The checks read an entity's attributes table by its header,** so Method 0.7.8's Name column (`Attribute | Name | Type | …`) doesn't shift Type and Description. **And `mde prepare` moves the application off a port another program holds.** `.env.example` names 3092; when another application already runs there, the port step writes the next free port after it to `.env` (`MDE_RUNTIME_PORT`, with a comment saying why) and passes, instead of failing and leaving the agent to edit `.env` itself. The other program is left alone ([prepare](../specs/design/tools/prepare.md), step 7).

2026-12-10 — 0.4.78 — **An architecture that names its stack chooses it** (Method 0.7.6's `mdex-runtime` preset, `stack: mde-runtime`).

- **`mde init`:** after the architecture, the stack isn't asked; it prints *Stack: mde-runtime, chosen by the mdex-runtime architecture*. A different `--stack` is refused, before anything is written.
- **The Workbench's setup wizard:** the Tech Stack step is passed over, either way, and the review shows the architecture's stack.
- **`mdex-application`** (the contract for any stack) still asks for the stack.

2026-12-10 — 0.4.77 — **`mde prepare`**: the environment made ready before the build, on the `mde-runtime` stack ([prepare](../specs/design/tools/prepare.md); Method 0.7.5). The agent runs it once the architecture is confirmed and the design complete. Each step reports what it found, and a failure stops the steps after it:

- **project:** `mde.json`; the Method against the installed one.
- **stack:** the architecture's; only `mde-runtime` has a preparer yet.
- **design:** loads as the runtime validates it, or from the requirements before a design.
- **framework:** the starter's missing files written, none overwritten; the five script roles added when missing; the framework packages declared.
- **install:** `npm install`, only when `node_modules` is missing or `package.json` changed since the last prepare.
- **smoke:** the skeleton application (mdex `apps/skeleton`) copied into a scratch folder on a free port, linked to the project's installed packages, started, its tests run, stopped. A failure names the framework, not the project.
- **env:** `.env` from `.env.example` when missing. When an entity applies `user-account`: `AUTH_MODE=local`, `AUTH_SECRET`, `NODE_ENV=development`, `AUTH_BYPASS`, `AUTH_DEV_PASSWORD`, and `AUTH_ADMIN_ROLE` (from the seed's `$users`, which must hold someone). A value already set is kept.
- **persistence:** json, the data folder writable; postgres, the database reached (created when missing) and the runtime's own tables made.
- **port:** free, or held by this same application, whose running instance the dry run then uses and leaves running.
- **dry run:**
  - started; `/health` with the design's entities;
  - with logins: a session for a role, a read, 401 with no session, and 403 for a user none of whose roles may read (checked with `/auth/me`);
  - `/meta`, the pages built, the tests, stopped;
  - the dry run's records are removed when there were none before, so the first real start loads the seed.
- **record:** `evidence/prepare/prepare.json`, and a *Prepared* (or *Not prepared*) line in Status, replaced each time.

**It gives the reason, not where to look.**
- **The last line says what failed and why:** *Not prepared: design failed: the application has no entity yet…*
- **The steps a failure stops** are one line, naming it: *not run, since design failed: framework, install, …*
- **Failing tests are named with their messages,** from the JUnit results (the smoke test's and the application's): *1 test failed: "employees have a manager": Employee e5 has no manager (1 !== 2)*.
- **A page build that fails gives Vite's error** (runtime 0.21.1): *The pages did not build: Could not resolve "./missing-module.ts" from …*
- **A design step that fails** says what is missing and when to run it.

Code: `src/cli/prepare.ts` (`Preparer`, `EnvFile`), using the runtime's App Runner, starter and model loader. Tried on a copy of the pages demo (13 entities, logins), every step passing; not yet a test of its own.

- **Fix: `mde init` with no folder no longer makes the current folder the application.** It made whatever folder it ran in an application named after it (`benchmarks/temp` became "temp"). Now:
  - **with a folder:** that folder;
  - **with only `--name`:** a folder of that name under the current one;
  - **with neither:** it asks, *Application name or folder* (a bare name becomes a new folder here, a path is used as given);
  - **non-interactive, with neither:** it stops and says how to name it.

  `initTarget` (exported) decides it; `app-scaffold.test.js` tests it.
- **`mde init` on the `mde-runtime` stack writes `.env.example`, not `.env`:** `mde prepare` writes `.env`. Other stacks keep their `.env` from `mde init` until each has a preparer. `app-scaffold.test.js` expects it.

2026-12-10 — 0.4.76 — `AGENTS.md` and `CLAUDE.md`, as `mde init` writes them, tell the agent never to take control of the user's computer (Method 0.7.4's bootstrap says the same). In the requirements benchmark (`benchmarks/req`), a Codex agent twice reached for the user's desktop: to open Claude Code, which a prompt file named by mistake, and to check the prototype's pages in the user's own browser by computer control. The user stopped both.

- **What they now say:** don't drive the user's desktop, their own browser or their other applications, and don't read outside the project but the framework it uses. To see the application, use its API, its tests, or a headless browser of the agent's own (Playwright); when only a person can judge it, ask the user to look.
- **Existing applications** get it through the Method's bootstrap (`mde update`); their `AGENTS.md` and `CLAUDE.md` aren't rewritten (mde `specs/architecture/agent-sequence-flow.md`, gap 3).

2026-12-09 — 0.4.75 — The App view's Pages tab builds the application's pages with `@ai-mde/pages`' `templatePages` (0.17.0), as the application's own `RuntimeApp` does: the built-in templates (dashboards, profiles), then any registered. Before, it named `ProfilePages` and `DashboardPages` itself. On the pages demo the same 16 pages, identical. Templates an application registers in its own browser code aren't known to the Workbench.

2026-12-09 — 0.4.74 — Markdown is edited in **CodeMirror 6** (MIT): highlighting, line numbers, undo, find and replace, folding, wrapping, in the Workbench's theme ([editor](../specs/design/workbench/editor.md)). **Ctrl+S** saves and goes on editing, in CodeMirror and in the plain text box.

- **To build it:** `npm install`, then `npm run vendor:codemirror`. That writes `public/workbench/vendor/codemirror/codemirror.js` and its `LICENSE`; keep them in the repository, like the other vendored libraries. Until then the plain text box is used.
- **New:**
  - `src/workbench/vendor-src/codemirror.js` (the bundle's entry: `createMarkdownEditor`);
  - `scripts/vendor-codemirror.mjs`;
  - `views/markdown-editor.js` (`MarkdownEditor`, loaded the first time a file is edited);
  - `#docEditorCm` in `index.html`.
- **Development dependencies:** `codemirror`, `@codemirror/{state,view,commands,lang-markdown}` `^6.0.0`, `esbuild` `^0.25.0`.
- **Tests:** the browser tests type into whichever editor is on screen (`test/browser/editor.js`).

2026-12-09 — 0.4.73 — **Changed files** is a setting, off by default (the user: "'changed files' need to be an option in setting, and default to off"). It is the core's `changedFiles` switch, labelled File watching until now and on by default: watching the project, the Changed files list, and live refresh of the tree and open page. Off, the tree and the page are read when opened, or with Refresh.

- **`families.json`:** `changedFiles` is labelled Changed files, with `default: false`.
- **A `workbench.config.json` that says `"changedFiles": true` keeps it on**, as `mde/tools/workbench.config.json` does today; turn it off in Settings.
- **Tests:** `workbench-config.test.js` expects it off with no configuration file; the browser test of the Changed files panel turns it on (`bootCore({ changedFiles: true })`, a configuration of its own through `MDE_WORKBENCH_CONFIG`).

2026-12-09 — 0.4.72 — Fix (regression): Settings was redrawn on every file change in the project. It now redraws only when what it shows changes: the project's `workbench.json`, `navigation.yaml` or `mde.json`. It still never redraws over unsaved changes.

- **The router** passes the files changed since the last refresh to the view's `canReload(paths)`; `null` when they aren't known (a change the OS reported without its files, or **Refresh** clicked), and the view then redraws as before.
- **`app.js`** gathers the paths from the SSE "changed" messages (`_refreshPaths`) and empties them at each refresh.
- **The view contract** (`services/view-host.js`): `canReload(paths)`.

2026-12-09 — 0.4.71 — Fix: the App view's running application stayed at "Reading the running application…". `views/app-meta-view.js` (0.4.68) was in the running-app family but not in the client's view plugins (`services/plugins.js` `VIEW_PLUGINS` and its load order), so it was never loaded.

2026-12-09 — 0.4.70 — The Workbench loads a project whose `mde.json` leaves out a path: Specs, App, Work and Method default to `./specs`, `./app`, `./work`, `./method` (Method 0.7.3), instead of refusing the project with "Expected an mde.json manifest with Specs, App, Work, and Method paths". `type` must still be `"mde"`.

2026-12-09 — 0.4.69 — The App view's running application shows every answer, and each page's records, in the Workbench's JSON viewer (json-view), not as raw text.

- **`GET /api/app-meta/<path>?view`** adds `html`: the answer drawn by `renderJsonView` (tables for what repeats, the source folded below).
- **`app-meta-view.js`:** the JSON button and the Pages tab's Data use it. The Data tab shows all records (the viewer cuts at 1000), not the first 3.

2026-12-09 — 0.4.68 — The App view runs an application on the MDE runtime with the App Runner, and shows it as it describes itself: its server, APIs, meta model and pages. The pages' own Under the hood is removed (`@ai-mde/pages` 0.11.0).

- **Running it:**
  - for an application whose `start` is `mdex-app start`, `AppRunService` runs the starter's scripts (Start,
    Restart, Stop, Build, Test as `verify`);
  - its state is the App Runner's status: running (process, address), stopped or unhealthy, whoever started it,
    polled every 5 seconds;
  - Launch opens its address;
  - `app-run-view.js` draws it.
- **No second runtime:** the Workbench no longer starts its own runtime for such an application (`AppRuntime`
  answers 503: start it in the App view).
- **Reading it:**
  - `AppMetaService` and `GET /api/app-meta/<path>` (the running-app family) read GET only, of `/health`, `/meta`
    and its parts, `/model` and `/api/<Entity>`, as the Workbench (the runtime's token);
  - they never start it;
  - `/api/app-meta/pages` builds every page as the application's pages do (`@ai-mde/pages/runtime`, a new
    dependency: run `npm install`).
- **The App view's `{{appmeta}}`** (`app-meta-view.js`), with four tabs:
  - **Server:** address, runtime, model, persistence, authentication, designer, super-user role, health;
  - **APIs:** OpenAPI by entity, with roles and rules, a search, and the runtime's own endpoints;
  - **Meta model:** the parts with their schemas, and the entities;
  - **Pages:** each page's data map (drawn: choices, conditions, filters), panels, APIs, and data (shape and JSON).
  - Any answer can be read as JSON.
- **Spec:** `specs/design/workbench/running-app.md`.
- **Checked** against the demo (read only): health, meta, a refused record list read as the Workbench, a refused
  path, all 16 pages built, nothing on a port, and the App Runner's status.

2026-12-09 — 0.4.67 — Filters as a panel of their own: criteria that narrow the panels they apply to, kept in the address; the list keeps its search box (`@ai-mde/pages` 0.10.0, `@ai-mde/runtime` 0.19.1).

- **Spec:** `specs/design/framework/pages-by-convention.md`, Search and filters.

2026-12-09 — 0.4.66 — The page designer no longer reports an optional field no record has a value for as missing from the page data (`@ai-mde/pages` 0.9.1).

2026-12-09 — 0.4.65 — The super-user: `AUTH_SUPER_USER_ROLE`, a role that passes every authorization check, never the business rules (`@ai-mde/auth` 0.3.0, `@ai-mde/runtime` 0.19.0, `@ai-mde/pages` 0.9.0).

- **Spec:** `specs/design/framework/super-user.md`.

2026-12-09 — 0.4.64 — `mdex-app stop` and `status` find the application by its port when the record of its start is lost (`@ai-mde/runtime` 0.18.2).

2026-12-09 — 0.4.63 — A list a role may not read hides its panels instead of failing the page (`@ai-mde/pages` 0.8.1).

- **Spec:** `specs/design/framework/pages-by-convention.md`, What a role may not read.

2026-12-09 — 0.4.62 — A page's Under the hood: its data map (panels and context, drawn), the APIs it uses, the shape and JSON of its data, and its unsaved changes with what Save will send (`@ai-mde/pages` 0.8.0).

- **Spec:** `specs/design/framework/runtime-schemas.md`, A page's Under the hood.

2026-12-09 — 0.4.61 — Under the hood: a framework page in every application showing the server (address, health), its APIs (OpenAPI, with roles and rules) and its meta model (`@ai-mde/pages` 0.7.0).

- **Spec:** `specs/design/framework/runtime-schemas.md`, Under the hood.

2026-12-09 — 0.4.60 — The page designer in a running application: a page designed there is saved for everyone in `specs/design/ui.json` (`layouts`), and anyone signed in may design (`@ai-mde/runtime` 0.18.0, `@ai-mde/pages` 0.6.0).

- **Spec:** `specs/design/framework/runtime-schemas.md` (`layouts`, `PUT`/`DELETE /meta/ui/layouts/<page>`, who may design); `pages-by-convention.md`, the decision.
- **A demo:** `mdex/apps/pages-demo`, hr-runtime's design on the starter, port 3094.

2026-12-09 — 0.4.59 — The workflow part of `/meta`: the capability designs' processes, each BPMN 2.0, for OWF to run (`@ai-mde/runtime` 0.17.0, Method 0.7.2).

- **The design schema's `processes`** (Method 0.7.2), from the `bpmn-process-mode` branch, unchanged. The runtime's shipped copy is the same, as its test checks.
- **The runtime contract:** scenarios M6 (`/meta/api`) and M7 (`/meta/workflow`).
- **Spec:** `specs/design/framework/runtime-schemas.md`, the workflow part, to be verified by the OWF side.

2026-12-09 — 0.4.58 — The application's API as OpenAPI 3.1, generated from the model and served at `/meta/api` (`@ai-mde/runtime` 0.16.0).

- Spec: `specs/design/framework/runtime-schemas.md`, the `api` part. It builds on the Method's API Contract concept, the `openapi-contract` Feature and the runtime roadmap's "OpenAPI from the design".

2026-12-09 — 0.4.57 — `/meta` built on the existing design: the data model and use cases are the capability design schema's, access control is the Method's authorization format with a schema (`@ai-mde/runtime` 0.15.0).

- **The runtime contract's scenarios** gain M1 to M5, for `/meta`, beside C1 to C3, which stay (`test/runtime-contract/SCENARIOS.md`).
- **Spec:** `specs/design/framework/runtime-schemas.md` records what each runtime schema reuses: the capability design schema, the authorization format, the parked BPMN processes for the workflow, and the existing API contract and OpenAPI Feature.

2026-12-09 — 0.4.56 — Runtime schemas and `/meta`: an application on the runtime describes itself, starting with its UI (`@ai-mde/runtime` 0.14.0, Method 0.7.1).

- **Runtime schemas** are formal artifacts shipped with the runtime (`@ai-mde/runtime/schemas/`), one per concern: UI first, then the data model, use cases, workflow and access control. "Capability" stays the business capability.
- **The UI definition** is `specs/design/ui.json`, valid against `ui.schema.json` and checked when the runtime starts. Pages move there from the capability design: dashboards and the application's own pages.
- **`/meta`** serves the index, `/meta/ui`, `/meta/ui/schema` and `/meta/ui/catalog`.
- **`mde pages`** reads the UI definition as the runtime does.
- The test of the runtime's shipped schema follows the rename `contract/` → `schemas/`.
- Spec: `specs/design/framework/runtime-schemas.md` (new).

2026-12-09 — 0.4.55 — `mde pages`: the page catalog, every page and what it does, written to `specs/design/page-catalog.json` (`@ai-mde/runtime` 0.13.3).

- A link names an entity and a function, and the catalog says which page performs it for the person's roles.
- The catalog is the runtime's `PageCatalog`; the file is generated, never edited.
- Spec: `specs/design/framework/pages-by-convention.md`, "The page catalog".

2026-12-09 — 0.4.54 — Framework first, step 7 continued: designed dashboards drawn by convention, and the application's UI choices in `specs/design/ui.json` (`@ai-mde/pages` 0.3.0, `@ai-mde/runtime` 0.13.2).

- **Dashboards:** a designed dashboard's `measures` are drawn as tiles, for its roles.
- **`specs/design/ui.json`:** style, navigation per role (landing page and menu), and profile overrides. It is the AI's recommendation for navigation and style, for the user to approve.
- Spec: `specs/design/framework/pages-by-convention.md` (the decisions and what is built), `specs/architecture/framework-first.md` (progress).

2026-12-09 — 0.4.53 — Framework first, step 8: the one-page guide to building on the runtime, and the re-run of the trial set up (`@ai-mde/runtime` 0.13.1).

- **The guide** is mdex `docs/building-an-application.md`, read instead of the framework's source. In the first trial, reading the source cost about $16 of $27.45.
- **The re-run is set up** in `samples/hr-runtime2`:
  - hr-dot-net2's requirements, unchanged;
  - the framework's starter, written without the Method's process files;
  - a short fixed prompt in `work/build-prompt.md`, pointing at the guide.
- Spec: `specs/architecture/framework-first.md` (progress), `specs/design/tools/build-cost.md` (the re-run).

2026-12-09 — 0.4.52 — ABE retired (Method 0.7.0): the capability groups entities, composition says which are parts (`@ai-mde/runtime` 0.13.0).

- **`mde verify`:**
  - **Entity files** (`cli/entity-files.mjs`) are read directly under each capability and in entities' folders at any depth; a folder's `events/` holds none.
  - **Entity placement** checks that each folder inside a capability holds the spec of the entity it is named after. The capability's overview lists `## Entities` (`## ABEs` still read).
  - **The diagram inventory** asks one logical data model per capability, or one page per main entity with parts (an `erd-<abe>.md` counts).
  - **The coverage report** reads a page's `entity` (`abe` still read).
- **The Workbench:**
  - **The tree** gives a folder no type (the `abe` type is gone), and lists an entity's folder with that entity first.
  - **Entity data** lists the main entities with their parts, from the runtime's `mainEntities`.
- Tests updated: `abe-runtime`, `specs-checks`, `authorization-cli` (a new case: entities directly under a capability, nested parts, `events/`).
- Framework first, step 6 done (`specs/architecture/framework-first.md`).

2026-12-09 — 0.4.51 — The framework's pages moved into mdex as `@ai-mde/pages`, beside the runtime (`@ai-mde/runtime` 0.12.1).

- `mde init --stack mde-runtime` gives an application `@ai-mde/pages` like the framework's other packages, and its `main.tsx` is `RuntimeApp`.
- Specs: `specs/architecture/framework-first.md` and `specs/design/framework/pages-by-convention.md` name `@ai-mde/pages`.

2026-12-09 — 0.4.50 — Framework first, step 7: the page framework draws an application on the runtime (`page-framework` 0.1.0, `@ai-mde/runtime` 0.12.0).

- **`page-framework` reads the runtime:**
  - its `GET /model` becomes the framework's model;
  - a profile page for each root entity, by convention;
  - the runtime's API is the pages' source;
  - `RuntimeApp` draws the whole application, with a menu by role.
- **`mde init --stack mde-runtime`** writes an application whose pages are `RuntimeApp`, with `page-framework` by path, when it is beside the framework.
- Specs: `specs/design/framework/pages-by-convention.md` (what is built, what is left) and `specs/architecture/framework-first.md` (progress).

2026-12-09 — 0.4.49 — Composition: Method 0.6.1 keeps a design relationship's Kind, and the runtime cascades a parent's delete to its composition children (`@ai-mde/runtime` 0.11.0).

- Framework first, step 6, first part. Removing ABE from the Method is the step's second part, inventoried in `specs/architecture/framework-first.md`.

2026-12-09 — 0.4.48 — `mde init --stack mde-runtime` writes the framework's starter; the runtime runs, starts and probes every application the same way (`@ai-mde/runtime` 0.10.0).

- **`mde init --stack mde-runtime`** writes the runtime's starter (`@ai-mde/runtime/starter`):
  - `package.json`, whose `start`, `stop`, `status`, `restart`, `build` and `verify` are the App Runner's (`mdex-app`);
  - the application's class, the pages' shell and data-access module, and a first test;
  - `tsconfig.json`, and the `.env` lines (`MDE_RUNTIME_PORT`, `MDE_PROBE_URL`, `AUTH_MODE`).
  
  A file the folder already has is kept. Other stacks are unchanged.
- **The runtime serves `mde probe`'s two endpoints** (`/api/__mde/operations`, `/api/__mde/session`), so an application on it is probed with nothing of its own.
- Framework first: steps 3 to 5 done (`specs/architecture/framework-first.md`). Tests: two in `test/app-scaffold.test.js`.

2026-12-09 — 0.4.47 — Framework first, phase 1 begun: the plan, and the runtime's three defects fixed (in mdex, `@ai-mde/runtime` 0.9.1).

- **The direction is decided:** `specs/architecture/framework-first.md`. Each architecture has a runtime framework, generated once. An application is a thin layer on it: the framework provides the tooling, the App Runner, login, authorization and pages by convention, and the AI provides the design, the style and the navigation, and code only where the framework has none. Composition replaces ABE. A state transition table is proposed: every state move is a named action, never `update`.
- **Step 1, mdex studied:** `specs/design/framework/pages-by-convention.md` gains "What exists today".
  - hr-prototypex already has generic list, profile, wizard and dashboard pages, driven by a hand-written copy of `GET /model`.
  - The runtime serves pages but does not draw them.
  - A design's relationships keep no Kind, and no cascade is applied.
- **Step 2, the runtime's defects:** see mdex's `CHANGELOG.md`. A new tools test, `test/runtime-shipped-contract.test.js`, checks that the design schema and Feature catalog the runtime ships are the Method's.

2026-12-09 — 0.4.46 — `mde cost`: what building an application cost, from the coding agent's transcripts, measured the same way for every build.

- **`mde cost [project] [--transcripts <dir>] [--dry-run]`** (new, `src/cli/build-cost.ts`): reads every Claude Code transcript of the project's folder, subagents included; counts each model call once by its message id; prices the tokens once at fixed rates (input $5, output $25, cache read $0.50, cache write $6.25 and $10 per million, the rates the earlier comparisons used). Also reports model calls, the person's prompts, the models and the time worked. Writes `evidence/cost/cost.md` and `cost.json`, so the figure outlives Claude Code's 30-day transcript clean-up.
- Checked against hr-dot-net3, the one earlier build whose transcripts remain: $87.70, as the independent evaluation found.
- Spec: `specs/design/tools/build-cost.md` (the measure, the command, the rules of a fair comparison, and the hr-runtime trial). Test: `test/build-cost.test.js`.

2026-12-08 — 0.4.45 — Workbench: Mermaid diagrams are laid out with ELK, so large data models have far fewer crossing lines.

- **Diagram layout** (new core setting, Settings → Plugins and tools → Shell and navigation; `plugins.diagramLayout`): `ELK` (the default) or `Standard` (Mermaid's own layout). ELK places boxes so fewer lines cross and routes edges around boxes; edges between the same two boxes share one line. The spec files do not change: no `layout: elk` in them, and they still render anywhere Mermaid does.
- Vendored `@mermaid-js/layout-elk` 0.2.3 (MIT; the line for Mermaid 11) in `public/workbench/vendor/mermaid-layout-elk/`: the browser entry and the chunks it reaches, about 4.9 MB, loaded only when the first diagram is drawn with ELK. If it cannot be loaded, the diagrams are drawn with the standard layout.
- `components/object-links-mermaid.js`: class `MermaidLayout` registers ELK with Mermaid once and chooses the layout from the running settings (`NavPreferences.running`, new).
- Spec: `specs/design/workbench/diagrams.md` (new); `settings.md` lists the setting.

2026-12-08 — 0.4.44 — Workbench: Settings by component; each component declares its own settings and views, and Plugins and tools are one tab.

- **Settings → Plugins and tools** (replaces the Views, Tools and Plugins tabs): one group per component, the core first, each with its switch (on or off; AI Assist's Live, Demo, Off), its settings, its views and its tools (each shown or not, with its block). **✎ Arrange on the page** opens Customize mode for the order; **Own order everywhere** puts every tool back in its own place. Settings now has three tabs: Navigation (the left panel), Plugins and tools, This project.
- **Each component declares what can be set for it**, in its family's entry in `families.json`: `settings` (key, label, kind, choices, default, site value) and `views` (key, label, what opens it). The core declares its own the same way (Editing, File watching, Content search, Log files; Types, Tags, Graph); AI Assist declares its Mode, which is its switch. The core's code (`workbench-settings.ts`, `settings-view.js`, `nav-preferences.js`) no longer names any component: the hard-coded lists of plugin settings, navigation controls and views are gone.
- **`DeclaredSettings`** (new, `src/server/family-settings.ts`): reads, checks and fills the declared settings; `settingsFrom` (startup and Settings alike) uses it, so a value is checked against its declaration, a family's switch setting and the family stay one switch, and the site preset's values come from the declarations. The manifest's own check (`FamilyManifest.problems`) reports a setting or view key used twice, a default or site value not allowed, or a switch the family does not declare.
- **The header's, footer's and right panel's controls are tools** of four new blocks: `title-tools` (Project switcher), `header-tools` (Review picker, Search box, Current user), `footer-tools` (Theme selector), `panel-sections` (Changed files). They are shown or hidden like any tool, in Settings and in Customize mode. The older `"navigation"` key is read as those tools hidden, and the next save writes it as `"tools"` and drops it; a save that sends `navigation` is refused.
- `GET /api/workbench-settings` answers `components` (each family's declarations and state) and `views` (with their family) instead of `plugins`, `families` and `navigation`.
- Specs: `specs/design/workbench/settings.md` (new), `page-blocks.md` (the new blocks and tools), `customizer.md`, `requirements/workbench/extensibility.md` (E9), `customization.md` (C11), `architecture/workbench.md` (the Settings extension point).
- Tests: `workbench-settings.test.js` (components and their declarations; views by family; the older navigation key read and dropped; values checked against declarations), `tool-layout.test.js` (the new blocks' tools; Settings naming no component).

2026-12-08 — 0.4.43 — Workbench: Customize mode; the Workbench's tools arranged on the live page (customizer release 2).

- **✎ Customize** (new, in the left panel's footer beside the theme; also **Customize on the page** in Settings → Tools) puts the page in Customize mode (`components/customize-mode.js`, `CustomizeMode`). A bar on top says what to do, with Save and Cancel; each block starts with its name; every tool shows, outlined, even one its own rule hides now (Live off an entity), so it can be arranged; a hidden tool shows faded and struck through.
- **Drag** a tool onto another of its block to move it (before it, or after it past its middle); **click** it, or Space or Enter, to hide or show it; the **arrow keys** move a focused tool. No click reaches a tool while customizing. Each change shows at once. **Save** writes the same `"tools"` the Tools tab does, for the whole Workbench, and applies it; **Cancel** or Escape puts the page back as saved. A read-only site offers no Customize.
- The page mode `customize` is on while customizing (stacked pages do not open links beside the page).
- `Slot.js` gains `SlotInfo`: each block's label and purpose, shown by Settings → Tools and Customize mode.
- Specs: `specs/design/workbench/customizer.md` (Customize mode), `specs/requirements/workbench/customization.md` (C7 built), `specs/design/workbench/page-blocks.md` (the `customize` page mode, `SlotInfo`).
- Tests (`tool-layout.test.js`): moving by a step and by a drop, only within a block; hiding; what Save writes; Customize offered in the footer and in Settings, hidden until the Workbench may save, after the tools are in the page.

2026-12-08 — 0.4.42 — Workbench: the separation's code points to its specs.

- The Workbench's separation, event model, page blocks and customizer are specified in MDE's own specs (`specs/` at the repository's root: `requirements/workbench/`, `architecture/workbench.md`, `design/workbench/`), with the current work's state in `work/current/` (`README.md`, `status.md`, `questions.md`), as the Method's Current Work rules ask. Comments that pointed to the separation plan in `work/current/` now point to `specs/architecture/workbench.md`.
- `ClientExtensions.js` documents a slot item's `label`.

2026-12-08 — 0.4.41 — Workbench: the customizer, first release; every tool in the page's blocks can be hidden or moved, for the whole Workbench.

- **Settings → Tools** (new tab): each block of the page (Document tools, Tree tools, Details sections) with its tools in order, read from the page itself: the core's and those of the components that are on. Each tool can be hidden (unchecked) or moved up or down; **Own order** puts a block back as its tools placed themselves. Saved with the Workbench's settings and applied at once, without reloading.
- **Saved in `workbench.config.json`'s `"tools"`**, for every project the Workbench serves, keeping only what differs: `{ "document-tools": { "core.contents": { "order": 5 }, "entity-data-live": { "hidden": true } } }`. A save sends the whole arrangement; a save of other settings leaves it. The server checks its shape (`src/server/tool-layout.ts`, `ToolLayoutSettings`: known blocks, tool ids, `hidden` true or false, `order` a whole number from 0 to 10000) and refuses anything else (400). What it says of a tool whose family is off is kept for when the family is on again.
- **`core/ui/ToolLayout.js`** (new): applies the arrangement to the page (moves a tool's elements together, marks hidden ones `data-slot-hidden`, hidden with `!important` so a tool that shows itself stays hidden), lists the tools for Settings, and turns what the user arranged into what the file keeps. `PageSlots.mount()` applies it once the components' tools are in; `NavPreferences` gives it the saved arrangement on load and on save.
- **Every tool can be named:** the core's tools in `index.html` carry `data-slot-item` and `data-slot-label` (`core.edit` with Save and Cancel, `core.contents`, `core.stacked-pages`, review's `review-feedback`); a slot contribution takes a `label` (Live, Annotate and Suggest, the annotations count, Page annotations). `DEFAULT_SLOT_ORDER` moves to `Slot.js` (`PageSlots.js` still exports it).
- **Tests:** `tool-layout.test.js` (new: applying, moving and hiding; listing; what the file keeps; every tool named); `workbench-settings.test.js` (the `tools` key kept as sent, left by other saves, refused when malformed).
- Next: the in-place Customize mode on the same model; then layout and behaviour.

2026-12-08 — 0.4.40 — Workbench: every conditional document tool follows the open document; Edit and Contents no longer stay on a view.

- **`CurrentDocument.follow(handler)`**: runs the handler once for the document already open (null for none), then after every `DocumentChanged`. It is the one way a conditional tool follows the open document; Live (`EntityDataTools.js`) uses it.
- **`DocumentInfo.prose`**: whether the page shows paragraphs, list items or cells, worked out by the core when it shows the page (`DocumentInfo.hasProse`). `with(changes)` gives the same document with some facts changed.
- **Suggest** (annotations) follows the open document: shown on prose, hidden without a document (a view, the running app, Home, a page that failed). It no longer reads `#doc` or the page path, and is inserted hidden. While suggesting, it stays (as Done); when the session ends it follows the document again.
- **Edit and Contents** (the core's, `doc-viewer.js`) follow the open document too: Edit on an editable file, not while editing; without a document, both go and the contents panel closes. Fixes: after leaving a markdown file for a view (the annotations list, Releases) or a page that could not be opened, Edit and Contents stayed on the toolbar, and Edit opened the previous file's text over the view.
- **Saving a file** in the editor announces its new version (`DocumentChanged`), so what depends on the document follows the saved file.
- **Tests** (`page-slots.test.js`): `follow` running once then on every change; `with`; the one prose rule; Live, Suggest, Edit and Contents following the open document, and Suggest reading neither the page nor the path.

2026-12-08 — 0.4.39 — Workbench: the event model; plugins hear every change of the open document, and Live is entity data's own tool.

- **`CurrentDocument`** (new, `public/workbench/core/CurrentDocument.js`): the one service that knows which document the main panel shows. The document view calls `show(DocumentInfo)` once the document is on the screen; it publishes **`DocumentChanged { document, previous }`** whenever that is another document or a new version of it, and with `document: null` when the main panel shows none (a view, Home, a page that could not be opened). A document shown again unchanged announces nothing. A plugin that starts late reads `currentDocument.document`.
- **`DocumentInfo`** (new, `core/DocumentInfo.js`): what a plugin may know of the open document, frozen: `path`, `title`, `type` (the artifact type), `name`, `editable`, `version`.
- **`DocumentSelected { path }`**: published by the shell on every navigation, before the page loads; when what is asked for is no document (Home, a view's address), the open document is cleared. **`FilesChanged { paths }`** is now published by the live reload.
- **The event catalog** (`WorkbenchEvent.js`) is the model: grouped, each event with its publisher, timing and payload, and the rules (past tense; one publisher; published after the change; state also in a core service). Removed: `DocumentOpened`, `ProjectSwitched` and `SelectionChanged`, declared in 0.4.35 but never published (switching project reloads the page).
- **Live moves to the entity-data family** (`families/entity-data/EntityDataTools.js`, with `entity-data.css`): it inserts `⚡ Live ↗` into the document tools at position 5, shows it on `DocumentChanged` when the document is an entity, and opens the Entity Data window. The core (`index.html`, `doc-viewer.js`, `style.css`) no longer shows, hides or names it. The pattern every conditional tool follows is written in that file's header.
- **Tests** (`page-slots.test.js`): `CurrentDocument` announcing each change once with what it was; `DocumentInfo` from the server's answer; the core naming no Live; every event in the catalog documenting its payload and being published somewhere. `extension-registries.test.js` uses `DocumentSelected`.

2026-12-08 — 0.4.38 — Workbench: components add their own chrome, styles and commands to the page; annotations is the first (separation, step 2c).

- **Named blocks** (new, `public/workbench/core/ui/`): the Workbench defines the places where tools and panels go (`Slot`: `document-tools`, every tool for the open document; `tree-tools`, above the tree filter; `details-sections`, sections about the page in the Details tab), each declared once in `index.html`. The core's own tools are written inside their block at a position (`data-slot-order`: in the document tools, Live 5, Edit 100, Contents 110, Stacked pages 120); a component inserts its own icon at its position by registering `{ id, slot, order, render() }` (Annotate and Suggest at 10). `PageSlots` inserts them, tagged `data-family="<id>"`, before the components' startup runs. A block is `display: contents`, so its tools sit in the toolbar's row as if written there.
- **Styles**: a component registers its own stylesheet; `PageSlots` links it. A component that is off is not loaded, so neither is its CSS.
- **Commands** (new, `core/Commands.js`): what a component can do, registered under an id and run by anyone with that id, without importing it; one owner per id; a command of a component that is off answers `undefined`. Events say what happened; commands ask for something.
- **PageMode** (new, `core/PageMode.js`): a component working on the open page says so (`enter("annotate")`). Stacked pages (`page-stack.js`) ask it instead of reading annotations' body classes; document tabs (`doc-tabs.js`) keep the page's tab on the new `PageWorkStarted` event instead of listening to annotations' buttons. New events: `PageModeChanged`, `PageWorkStarted`.
- `ClientExtensions` gains `slots`, `styles` and `commands`, and loses `detailsSections` and `actions` (unused; the `details-sections` block and commands replace them).
- **Annotations** moves to `public/workbench/families/annotations/`: `annotations.js` (was `views/annotations.js`), `AnnotationsChrome.js` (its count, toolbar buttons and Details section, taken out of `index.html` with the same ids), and `annotations.css` (its 52 rules, taken out of `style.css`). It registers the commands `annotations.open-view` and `annotations.set-mode`, and the modes `annotate` and `suggest`.
- **The core names no annotations element:** `file-details.js` places the whole Details slot (the `details-sections` block) instead of review's and annotations' sections; the navigation file's `notes` part is the `tree-tools` block (`tree-tabs.js`); `style.css` hides an off family's slot chrome by `data-family`, and the Details sections share the core's `.details-plugin-section` frame. Two dead rules (`#right-pane-annotations`, `#annotations-section`) are removed.
- **Tests:** `page-slots.test.js` (new: slot order and owners, stylesheets linked once, a missing slot reported, commands, page modes, `index.html` declaring every slot and holding no annotations chrome, `style.css` holding no annotations rule, the core reading no annotations class or id). The boundary test walks client folders recursively and counts a family folder's stylesheets; `current-page.test.js` and `family-switches.test.js` follow the move; `extension-registries.test.js` drops the Details-sections case.
- Still to move: review's section in the `details-sections` block is still written in `index.html`, and `app-host.js` and `review.js` mark their chrome `data-annotations-ui` so annotations ignores it (a core attribute should replace that).

2026-12-08 — 0.4.37 — Workbench: annotations calls no other component, and no component calls it (separation, step 2b).

- **`CurrentPage`** (new, `public/workbench/core/CurrentPage.js`, in the core): the page the user is on, as every component names it: the document's path, or, while a view embeds another application's page, that page (`app:/employees`). Annotations, review and the running app ask it instead of each other.
- **New events** (`WorkbenchEvent`): `RefreshSettled`, `DetailsShown`, `ViewShown`, `PageShown`, `EmbeddedPageChanged`, `EmbeddedPositions`, `EmbeddedAnnotateRequested`, `OpenEmbeddedPage`, `AnnotationsChanged`. A **startup** extension point: a component registers what runs once the shell has loaded; `app.js` awaits them where it awaited `initAnnotations`.
- **Annotations** (`views/annotations.js`) imports only the core and exports only `init` and its view. It no longer takes review's `getReviewState` and `loadPageReviewIntoForm`, the running app's `getAppFrameContext`, `hideAppHost` and `loadPrototype`: it publishes `AnnotationsChanged` and `PageShown`, asks for an app page with `OpenEmbeddedPage`, and opens a prototype page through the view registry. It hears the refresh, the Details panel and the embedded app through events.
- **The running app** (`views/app-host.js`) reports its iframe's route to `CurrentPage` and publishes the bridge's positions and annotate requests as events; it shows an app route when asked (`OpenEmbeddedPage`) and steps aside when another view is shown (`ViewShown`). It no longer exports `getAppFrameContext`.
- **Review** gets the current page from `CurrentPage`, and reloads its page form on `AnnotationsChanged` and `PageShown` (registered in its contract), instead of annotations calling it.
- **The shell** (`app.js`) loses its 11 annotation placeholders; the Details panel (`file-details.js`) publishes `DetailsShown` instead of calling annotations; `services/plugins.js` loses the annotations load-order constraint.
- **Tests:** `current-page.test.js` (the current page, its announcements, and that annotations imports no other component and the running app, review and the shell call none of its functions). The boundary test scans `public/workbench/core/`.
- Still in the core and next (step 2c): the annotations chrome in `index.html` and its rules in `style.css`, and moving its client files into `public/workbench/families/annotations/`.

2026-12-08 — 0.4.36 — Workbench: the annotations component's server part in a folder of its own (separation, step 2a).

- **`src/families/annotations/`** holds the whole server part of the annotations component, as classes: `AnnotationsServerPlugin` (its plugin), `AnnotationRoutes` (was `routes/annotations.ts`'s exported function), `PageAnnotationsService` (moved from `services/`), `NotesService` (was `services/Annotations.ts`), `JsonLinesStore` (its records; replaces `design-data/notes.ts`'s functions and the core context's page-annotation loading), `AnnotationFiles` (where its records live), and its tests (`test/`).
- **One component, not two halves.** Page annotations were a core-dispatched family plugin, and notes a runtime plugin (`server/plugins.ts`) loaded with the model. Now one plugin serves both, so notes no longer wait for the model, and are there in knowledge mode too.
- **The core no longer knows annotations.** The core context loses `notesFile`, `pageAnnotationsFile`, `pageAnnotations`, `savePageAnnotations` and `annotationScreenshotsDir`, and the runtime context its `notes`. In their place the core offers `configuredPath(key)`, a project's configured path by key, from which the component finds its own files.
- **A new extension point, watch exclusions:** a component names the files it writes itself, so the live reload doesn't announce them as changes; `FamilyServerPlugin.contribute(extensions)` registers it.
- **The manifest** (`families.json`, `families.ts`): a family may name its own `folder`. The boundary test checks that every folder under `src/families/` is a family's, that a family's folder imports only the core and itself, and that the core reaches it only through the plugin registry.
- **Tests:** `src/families/annotations/test/` (`annotations-api.test.js`, moved; `annotation-stores.test.js`, new); `npm test` and `scripts/coverage.mjs` now also run `src/workbench/src/families/*/test/*.test.js`. `external-and-blank-app.test.js` reads the notes path through `configuredPath`; `design-data-notes.test.js` is replaced.
- Next, step 2b: the component's client part.

2026-12-08 — 0.4.35 — Workbench: the core's extension points, server and client (separation, step 1).

- **Server** (`src/core/server/extensions/`, one class or interface per file): `ExtensionPoint<T>`, an ordered list of contributions by owner; `ServerExtensions`, the project's points: **routes**, **document enhancers** (add to a rendered document what a component knows of it), **save validators** (refuse an invalid save of a file a component owns) and **path resolvers** (a component's addresses, such as `entity:Order`, to files); `RouteContribution`, `DocumentEnhancer`, `SaveValidator`, `PathResolver`; the data shapes in `types.ts`.
- **The family server plugins now plug in through the routes point:** `FamilyServerPlugins.registerInto(extensions)` replaces its own `handle` loop, and the core dispatcher asks `extensions.handleRoute`, never the plugins' list.
- **Client** (`public/workbench/core/extensions/`, in the shell family): `ExtensionPoint`, `ClientExtensions` with **tree decorations**, **Details sections** and **actions**, and the `EventBus` with `WorkbenchEvent` (document opened, files changed, project switched, selection changed). Not wired into the shell yet: annotations moves onto them next (step 2).
- **Tests:** `extension-registries.test.js`; the boundary test scans `core/extensions/`.
- The plan: `work/current/workbench-separation-plan.md`. The components (the user, 2026-12-08): annotations, running app, review, AI Assist, entity data, custom views (formerly engineering views), and method documents.

2026-12-08 — 0.4.34 — Workbench: this machine only by default, no cross-site requests, no saves under dot-folders.

- **Listens on `127.0.0.1` by default** (`server/main.ts`), not every interface: with no authentication, anyone on the same network could read and write project files, start the app's scripts and use AI Assist. `--host 0.0.0.0` or `MDE_WORKBENCH_HOST` still opens it, as a choice.
- **`RequestGuard`** (new, `src/core/server/RequestGuard.ts`), the first check on every request of the Workbench and the setup wizard: the Host header must name this machine, an IP address, the listening host or one in `MDE_WORKBENCH_ALLOWED_HOSTS` (stops DNS rebinding); a cross-site request (`Sec-Fetch-Site: cross-site`) is refused unless the runtime's CORS policy allows its origin. Before, any web page the user opened could make the Workbench act with a plain image: `GET /ai/ask-stream` runs an agent with its permissions skipped. Refused with 403.
- **`CorsPolicy`** (new, `src/core/server/CorsPolicy.ts`) replaces `server/cors.ts`'s exported functions, as a class: the start of the server's move to classes with no exported free functions.
- **Saves refuse any file under a dot-folder** (`FileService.putFile`): `.git/config` could make git, which the Workbench runs, execute a command; `.github`, `.vscode`, `.claude` likewise. A dot-file in an ordinary folder is still the project's own.
- **Tests:** `request-guard.test.js` (known hosts, cross-site refused with or without an Origin, same-origin, same-site and typed URLs pass, the CORS exception, the environment, the default host); `FileService.test.js` (dot-folder saves refused); `runtime-cors.test.js` uses the class.
- From the [Workbench review](../work/current/workbench-review.md), findings S1–S3. Still to do there: a session token, the AI request off GET, JSON-only bodies, AI Assist's default.

2026-12-01 — 0.4.33 — Workbench: a folder that is not an MDE project shows its files, not Specs and Work.

- A folder without `mde.json` took every area (Specs, App, Work, Method) as the folder itself, so the tree showed the whole folder under Specs, again under App and Work, and its own `design/` as if it were the Design specs. It now has no areas: its default navigation is `navigation.folder.yaml`, a Files tab of the folder and the Activity tab. A location such as `@specs` in its own navigation.yaml is an error that says why.
- Test (`test/navigation-model.test.js`): a plain folder's default.

2026-12-01 — 0.4.32 — Workbench: plugins and families apply when saved; Changed files in Settings.

- **No restart for plugins and families:** saving them on Settings puts them in the running configuration and drops the built projects, so each is built again with them on its next request; the page reloads to take them. Only a real change does this (saving navigation or views alone rebuilds nothing). Anything open in a project (its live refresh, the running application's runtime) starts again with it.
- **Changed files** (the right panel's list of files changed while the page is open) is a switch on Settings › Navigation, under "Header, footer and right panel"; it needs file watching on.
- Tests (`test/workbench-settings.test.js`): the apply hook, and the new control.

2026-12-01 — 0.4.31 — Workbench: navigation.yaml names the panel's parts as its own keys.

- **Each part is its own line:** `notes:`, `find:`, `filters: [type, status]` (the two filters, on one row), `tabs:`, `buttons:`. Leave a line out to hide that part; the separate `panel: [...]` list is gone from the default. An empty `buttons:` shows every button.
- Two parts on one line (`type-filter:  status-filter:`) is an error that says how to write it. A file in the older form (`panel: [...]`) is still read.
- Settings > Navigation's reference describes the new form. Moving a part in the file does not yet move it in the panel.
- Test: `test/navigation-model.test.js` covers the parts read from the keys, the filters' row, and the older form.

2026-12-01 — 0.4.30 — Tools: the Meta-model as a tree (Method 0.6.0).

- The Method's Meta-model moved into groups by purpose (`requirements/model/`, `design/interfaces/`, `work/feedback/`, `shared/`, …). The tools' references were rewritten with it; the Workbench finds every type by its file name wherever it sits (`TypeMetadata`), so the spec header's type link opens its new place.
- **An application not yet updated still verifies:** `mde verify` reads the capability design schema (`check-facts.mjs`) and the design vocabulary (`feature-catalog.mjs`) from the Meta-model's new place, else its old one, in the application's own copy of the Method.
- **Contract test** (`test/method-contract.test.js`): `entity` is at `requirements/model/entity.md`; every type has its own icon; the index and the groups' pages are as `method/scripts/metamodel-index.mjs` generates them.

2026-12-01 — 0.4.29 — Workbench: the left panel is navigation.yaml, edited on Settings > Navigation.

- **navigation.yaml** (work/current/navigation-model.md): the left panel's parts (`panel`), its tabs and their sections (`tabs`), and the buttons below the tree (`buttons`). The project's own file, beside mde.json, else the Workbench's default (`src/workbench/navigation.yaml`), which is today's panel: Application (Specs, Docs, App, Work, Evidence), Method (Method, MDE Docs), Activity (Timeline, Reviews, Releases, Git Issues). A project whose workbench.json writes its own "navigation" keeps it until it writes a navigation.yaml.
  - Applied: tree tabs and their folder and file sections, groups of them, an activity tab (only views and lists), `@specs` `@app` `@work` `@evidence` `@method` `@mde-docs`, `order` (Specs: requirements, architecture, design first; Work: goal.md first), and hiding the panel parts, buttons and activity items the file leaves out. Read and checked but not shown yet: `concepts` and `link` items.
  - A project file with errors is not saved; one broken by hand shows the default, with its errors in Settings.
  - `src/services/navigation/NavigationModel.ts` (new): reads, checks, resolves and saves it; `GET`/`PUT`/`DELETE /api/navigation` (`?check=1` checks only). `/api/tree` sends each section's tab and the `layout`; `components/tree-tabs.js` draws from it (the label rule stays for workbench.json navigation). Search covers the file's folders.
  - `src/services/navigation/YamlSubset.ts` (new): the part of YAML the file needs (mappings, lists, `[a, b]`, `{ id: x }`, quotes, comments), read without a dependency; errors name their line.
- **Settings > Navigation**: "Left panel", the file as text, with Save, Check, Revert and Reset to the default, its errors and warnings, what it shows (each tab's sections, the panel, the buttons), and how to write it. Then "Header and footer" (project switcher, review picker, search, current user, theme): the left panel's switches (tree filters, Reviews, Git Issues) left, since the file says them.
- **Test:** `test/navigation-model.test.js`.

2026-12-01 — 0.4.28 — Workbench: the review's right panel and header bar count the same way.

- **The bug:** the header bar's "13 / 56" is the page's place in the review; the right panel's "6 / 56 pages assessed" was the answers, in the same shape. The panel also counted every page of the review where the bar counted the pages being walked (fewer under "Show only modified"), and it was redrawn only on saving an answer, not on moving to another page.
- **Now** (`views/review.js` `reviewProgress`): one count, over the pages being walked, read by both. The panel says "Page 13 of 56 · 6 of 56 assessed · 56 changed", the bar "13 / 56" and "6 of 56 assessed", and the panel follows every page. Checked in a browser over three pages of samples/hr-dot-net3's review, and with "Show only modified".

2026-12-01 — 0.4.27 — Workbench: Settings in tabs, each switch once.

- **Tabs:** Navigation, Views, Plugins, This project. The last tab is remembered. Navigation, Views and Plugins are one form with one Save, saved to `workbench.config.json`; This project keeps its own form and file.
- **Each switch once.** The page offered some twice:
  - AI Assist as a plugin (Live, Demo, Off) and as a plugin family (on, off), which are one switch. It is now one row among the families; Off saves the family off too.
  - Types, Tags, Graph, Timeline and Releases as a navigation control (their button) and as a view; the notes count beside the Annotations view. Turning the view off already hides its button, so they are under Views only. Settings saved with one of the old button keys (`"navigation": { "graph": false }`) keep it until the next save, which drops it; turn the Graph view off instead.
- **Navigation** shows its controls by where they are: Header (project switcher, review picker, search, current user), Left panel (the tree filters), Activity tab (Reviews, Git Issues), Footer (theme). `NAV_CONTROLS` entries carry a `place`; the Current view, no longer reachable from a button, left Views.
- **Test:** `test/workbench-settings.test.js`: a view's button is not also a control, AI Assist is offered with its family, and an old key is dropped on save.

2026-12-01 — 0.4.26 — Workbench: the review's header bar names the page shown, not the one before.

- **The bug:** stepping through a review, the header bar showed the right counter (13 / 56) but the previous page's title ("Correct employee details" on "Establish employee record"). The bar was drawn when navigation started (`workbench:navigate`), and took its title from the page's title, which is set only once the new page has come.
- **The fix:** the document viewer announces `workbench:page-shown` once a page is on the screen with its title (or its error), and the review redraws its bar then (`views/doc-viewer.js`, `views/review.js`). Checked in a browser over five Next steps on samples/hr-dot-net3's review: bar title and page title agree each time.

2026-12-01 — 0.4.25 — Workbench: a review's numbers agree with each other and with the tree.

- **The bug:** samples/hr-dot-net3's review read "0 of 539 assessed · 56 changed", page 49 of 539, while the status filter offered "Changed in the review (276)" and "Not reviewed (56)". 483 of the 539 pages were package READMEs under `app/node_modules`: a review listed every Markdown file of its scope, in folders the tree never shows.
- **A review's pages are the pages the tree shows** (`ReviewsService`): it skips dot folders, `node_modules` and the configured `exclude` names, and folders git ignores, as `NavigationService.skipsFolder` does. A review made before this drops such pages when read, unless one holds a finding. hr-dot-net3's review now reads 0 of 56 assessed · 56 changed.
- **The status filter's counts are the review's:** "Changed in the review" is the review's pages that changed, not every file changed between its commits (282 there, `.gitignore` and `AGENTS.md` among them). "Changed since the last package" is offered only once there is a package; before, it read "Changed since the repository started (0)".
- **Test:** `test/ReviewsService.test.js` covers the skipped folders.

2026-12-01 — 0.4.24 — Workbench: the Timeline says "reviewed" only of what a finished review covered.

- **The bug:** a review of the working tree (no target commit) was read as baseline..HEAD, so every commit made after the review, today's included, showed "reviewed". And any commit in a review's range was "reviewed", though nobody had assessed a page.
- **Now** (`TimelineService` release statuses): **reviewed** is a commit in the range of a review that is done, closed or with every page assessed; **in review** (new) one in the range of a review still open; **pending** neither; **released** in the latest release. A working-tree review covers only the commits after its baseline made before the review was created.
- The status chip has a space before it, a tooltip saying what it means, and "in review" its own dashed style.
- **Test:** `test/timeline.test.js` covers an open review, a done one, and a commit made after a working-tree review.

2026-12-01 — 0.4.23 — Workbench: a Timeline commit shows its files in the right panel; every entry names its kind.

- **Click a commit** (or a release, or the uncommitted changes) in the Timeline: the right panel's Details shows it: its message, author and date, and the project's files it changed, each with its status (modified, added, deleted, renamed from …). Click a file to open it with what that commit changed in it marked (the commit diff of 0.4.22). The chosen commit stays marked, and stays shown when the Timeline redraws. `GET /api/timeline/commit?hash=` (`TimelineService.commit`: against the first parent; the first commit against nothing; `uncommitted`: the working tree's changes), paths relative to the project.
- **Every entry names its kind** before its title, as a small label: Commit, Release, Review, Work, Uncommitted. Before, only an icon said it.

2026-12-01 — 0.4.22 — Workbench: a commit's changes from the file history; Types, Tags, Graph and Settings as one row of buttons.

- **What a commit changed:** each row of the open file's Git history (the right panel's Details tab) opens, above the page, what that commit changed in the file: the review's "Changes" banner (section by section, words removed and added), titled by the commit, with a close button. A commit that added or removed the file, or left its text as it was, says so. `GET /api/reviews/commit-diff?path=&commit=` (`ReviewsService.commitDiff`: the commit's parent against the commit); `views/review.js` `showCommitDiff`, handed to the core's document viewer late-bound. With the review family off, the history stays a list.
- **Large sections no longer run the server out of memory.** The word diff compared every word of a section with every word of its other version; a long section (a changelog with no headings is one section) needed gigabytes, and the server crashed. It now sets aside the unchanged start and end first, and shows a middle still too large as removed and added whole. Reviews' diffs share it. The banner shows long unchanged stretches as their edges and "…".
- **One row of buttons below the tree:** Types, Tags, Graph and Settings, alike, each an icon over its label (`.panel-buttons`). Settings left the footer, which keeps the version and the theme. The row was also tied to the old Knowledge/Work menu (`data-menu-scope="knowledge"`), so a browser that had last chosen Work never showed Types, Tags or Graph; it no longer is.

2026-12-01 — 0.4.21 — Workbench: the Timeline loads ("Failed to load timeline: Not found").

- **The bug:** the Timeline view has always asked the server for `GET /api/timeline`, and no server answered it (the route was never carried over from the reference Workbench). It went unnoticed while the Timeline button could not be reached (0.4.19).
- **`GET /api/timeline`** (`services/TimelineService.ts`, `routes/timeline.ts`, new, review family): the project's feed, newest first, as the view reads it.
  - **Commits** touching the project's folder, the latest 200 on every branch, each with its author, parents, the local branches whose tip it is, and its column in the branch graph (a commit takes the column waiting for it, its first parent continues there, another parent takes a free one). A tagged commit is a **release**. Each commit's status: released (in the latest release), reviewed (in a review's baseline..target), or pending.
  - **Uncommitted changes** in the project, as one entry at the top, on the current branch.
  - **Reviews**, by when they were created, with their scope and how many pages are assessed.
  - **Work files**: files under `work/` named by their date (`2026-12-01-notes.md`), titled by their first heading.
  - Not a git repository: reviews and work files only.
- **Test:** `test/timeline.test.js` (a release, a branch and its merge, uncommitted changes, a review, a dated work file; and no git).

2026-12-01 — 0.4.20 — Workbench: an Activity tab for Timeline, Reviews, Releases and Git Issues.

- **Activity**, the third tab (`components/tree-tabs.js`): Timeline, Reviews, Releases and Git Issues, moved there from above the Application tab's tree (0.4.19). It holds no tree: on it, the tree and its filters give way to them (`body[data-tree-tab]`). It is there only while the review family is on.
- Opening a page in the Application or Method tree from Activity (a review's page) switches to that tab, as from any other.

2026-12-01 — 0.4.19 — Workbench: the left panel's tabs, Application and Method; Timeline, Reviews, Releases and Git Issues shown again.

- **Tabs above the tree** (`components/tree-tabs.js`, new, core): **Application** shows the project's own sections (Specs, Docs, App, Work, Evidence, …), **Method** the Method and MDE Docs. Until `navigation.yaml` says which section is in which tab, a section goes by its label: "Method" and "MDE Docs" are Method's. The tab bar shows only when both tabs have sections; the active tab is remembered per project; opening a page in the other tab's tree (a link, a search result, back/forward) switches to it. The filters (name, type, status) work within the active tab.
- **The Work section shows again**, on the Application tab: Timeline, Reviews, Releases, Git Issues. It was scoped to the old Knowledge/Work menu, whose switch had left the page, so it could never show.
- **Current is no longer a button** (its view stays, at `__current__`): the status filter's "Changed since the last package" covers it. Settings no longer offers the Current button as a navigation control.

2026-12-01 — 0.4.18 — Workbench: filter the tree by review or history status.

- **A status filter** beside the type filter, above the tree: it narrows the tree to the files with one status, and combines with "Find by name" and the type. Each status is offered only while it applies, with how many of the tree's files have it:
  - **History:** Not committed, and Changed since the last package (git, from `/api/vcs/status`, as the Current view; absent without git or with the review family off); Changed while open (the files changed on disk this session).
  - **Review**, while a review is open: Changed in the review, Not reviewed, Looks correct, Needs change, Needs clarification, Not applicable.
  - **Plan**, while a plan impacts files: Impacted by plan.
- A status that stops applying (the review closed) is dropped; while one is chosen, the tree follows the review's answers as they change. Git's statuses are read beside the tree, after it shows, so the tree is not slower to appear.
- `components/tree-status-filter.js` (new, core): `TreeStatusFilter`, `TreeStatus`; `components/tree-nav.js` uses it.

2026-12-01 — 0.4.17 — Workbench: view and edit a folder view's page from Settings.

- **Open**, on each folder view of Settings' project part, shows its page in the document viewer, whose Edit button edits it.
- **Copy to edit**, on a built-in folder view: a built-in page is the Workbench's own, shared by every project, so it is not edited in place. This copies it into the project's `views/` (under a name not yet taken), makes the copy the folder's view in `workbench.json`, and opens it. `POST /api/folder-views/copy { folder }` (`FolderViews.copyBuiltIn`), refused when editing is off.
- **Test:** `test/folder-views.test.js` covers the copy.

2026-12-01 — 0.4.16 — Workbench: a page that takes a moment shows "Loading…"; Settings adds navigation controls, views, and the project's folder views.

- **Loading (`views/doc-viewer.js`, `DocumentLoading`):** opening another page, the previous one stayed on screen until the new one arrived, and a slow page looked like an ignored click. Once 150 ms pass without the page, the previous one is cleared and "Loading <name>…" shown; a faster page replaces it directly, without a flash. Refreshing the page already open never clears it.
- **Settings, Workbench part (`workbench.config.json`), applied when saved, without a restart:**
  - **Navigation controls:** show or hide each one: the project switcher, review picker, search box and current user at the top; Timeline, Current, Reviews, Releases, Git Issues, the notes count and the tree filter above the tree; Types, Tags, Graph below it; the theme selector. Saved as `"navigation": { "<control>": false }`.
  - **Views:** turn off Types, Tags, Graph, Timeline, Current changes, Releases, Annotations, Roles or Notes. Its buttons and tree entries go with it; opened from a link or bookmark, it says it is off, with a link to Settings. Saved as `"views": { "<view>": false }`.
  - The file keeps only what is hidden. The catalogue (`NAV_CONTROLS`, `VIEW_SETTINGS` in `src/server/workbench-settings.ts`) names each control's elements; the client hides them with one stylesheet (`services/nav-preferences.js`, new, core), read on every page load, and the view registry turns the views off (`ViewRegistry.turnOff`).
- **Settings, project part (the project's `workbench.json`):** its folder views, the page a tree folder opens: add, change, remove, or replace a built-in one for the same folder. Folders and pages are relative to the project and inside it; a page is a Markdown file; one that does not exist is marked "not found". Applied at once: the tree reads them on every request (`NavigationService` now reads `ctx.views` fresh), and the watcher re-reads them when `workbench.json` is edited by hand. Refused when editing is off or the project is a read-only clone.
  - `src/server/folder-views.ts` (new): `FolderViews`, `GET`/`PUT /api/folder-views`; `context.ts` keeps the built-in views on the context (`builtInViews`) and uses its key rule.
- **Tests:** `test/folder-views.test.js` (new); `test/workbench-settings.test.js` covers navigation and views.

2026-12-01 — 0.4.15 — Workbench: links inside a Meta-model page open again.

- **The bug:** opening a type from a spec header (🧩 Entity) shows `method/metamodel/requirements/model/entity.md`, which lies outside the project (`../../…/method/metamodel/…`). Its relative links (`abe.md`, `../design/authorization.md`) were resolved against that path, and a path above the project was given up on. The link kept its raw `href`, which the browser fetched as a Workbench URL: a 404.
- **The fix (`views/doc-viewer.js`, `resolveRelativePath`):** leading `..` segments are kept, so the link names the real file and opens in the viewer; the server's access rules decide whether it may be read.

2026-12-01 — 0.4.14 — Workbench: a Settings page for the Workbench's own configuration, opened from a ⚙ Settings button in the left panel's footer, beside the theme.

- **`views/settings-view.js` (new, core, loaded on first use):** the page at `__settings__`.
  - **Plugins:** Editing, File watching, AI Assist (Live/Demo/Off), Content search (Memory/Disk/Off), Log files, each with what it does.
  - **Plugin families:** each one on or off.
  - Save and Revert buttons. It shows which file it saves to.
  - A setting saved but not yet running shows "running: …", and the page says a restart is needed.
  - On a read-only site it shows the settings without letting them be changed.
- **`src/server/workbench-settings.ts` (new):** `GET /api/workbench-settings` answers the file's settings, what the process runs with, whether they differ, and the settings to offer. `PUT` merges `{ plugins, families }` into the file and keeps every other key (port, host, accessRoot, folders, comments).
  - **Checks:** values are checked as startup checks them, so a refused value (400) leaves the file untouched. An unknown plugin is refused too. The file is written by rename.
  - **Where it saves:** `--config` or `MDE_WORKBENCH_CONFIG`, else `workbench.config.json` in the folder the Workbench was started for, created when missing.
  - **Refusals:** a read-only site refuses to save (403), and a file that is not JSON is never overwritten (409).
  - **Routing:** answered in `main.ts` before a project resolves, since the settings are for every project.
- **`workbench-config.ts`:** `settingsFrom(raw, site, file)` reads the plugins and families from a file's contents, shared by startup and the Settings page. `configTargetFor()` names the file, existing or not.
- **`services/shell-modules.js`:** Settings is declared lazily.
- **`index.html`, `style.css`:** the footer button and the page's styles.
- **`families.json`:** `views/settings-view.js` is in the shell.
- **`test/workbench-settings.test.js` (new):**
  - with no file
  - saving: other keys kept, a restart needed
  - refused values: a bad choice, an unknown plugin, an unknown family, the core switched off; the file is left untouched
  - a site saves nothing

2026-12-01 — 0.4.13 — Workbench: a content search result opens its file with the text marked and scrolled to (it opened the file only).

- **`services/document-find.js` (new, core):** `DocumentFind.apply(root, { text, snippet })` marks each occurrence of the text in the rendered document (`<mark class="search-hit">`) and scrolls to the one the result was for. A rendered document has no line numbers, so that one is the occurrence whose block (paragraph, list item, cell, heading, code) shares the most words with the result's line. It scrolls again after diagrams have rendered. Diagrams, scripts and the editor are left alone. A match split by formatting is not found. `DocumentFind.clear(root)` removes the marks.
- **`views/doc-viewer.js`:** `loadFile(path, { find })` applies it once the document has rendered, or at once when the same document is already shown. Opening the same document again without `find` clears the marks, except on a live refresh, which keeps them.
- **`components/search.js`:** a content hit opens with `find: { text, line, snippet }`.
- **`style.css`:** the marks: every occurrence in light yellow, the current one in amber.
- **`families.json`:** `services/document-find.js` is in the shell.

2026-12-01 — 0.4.12 — Workbench: search finds text inside files, not only their names. The project's text is indexed in memory in the background and kept current. A new option, `plugins.searchIndex`, chooses how: `"memory"` (the default), `"disk"` (also kept on this machine across restarts) or `"off"` (names only, as before).

- **`src/services/ContentSearch.ts` (new):**
  - **`SearchIndex`:** the text by project-relative path. A case-insensitive substring query returns one hit per file with its line and a snippet. Hits in a heading or a `title`/`name` field rank first.
  - **`SearchIndexBuilder`:**
    - Walks the navigation's folders and skips what the tree skips: dot folders, the `exclude` names, what git ignores.
    - Reads text files only (`TEXT_EXTENSIONS`), at most 1 MB each and 50 MB in all. Files with a NUL byte are skipped.
    - Re-reads a file only when its modified time or size changed, and drops files that are gone.
    - Applies the watcher's named changes one file at a time.
  - **`SearchIndexSnapshot`:** the `"disk"` snapshot, `~/.mdex/cache/search/<project>-<hash>.json.gz` (`MDEX_CACHE_DIR` overrides it). It is outside the project, so never in git, a read-only clone or a site. It is written by rename, and one for another project or of another format is ignored.
  - **`ContentSearch`:** runs them for one project.
    - The first build starts 1.5 seconds after the project loads, or at the first search, whichever comes first. No request waits for it.
    - In `"disk"` mode the build starts from the snapshot.
    - The watcher's changes refresh it; an unnamed change re-syncs it fully.
    - A search more than a minute after the last full sync starts another in the background, which covers a Workbench without file watching.
    - The snapshot is saved 5 seconds after changes settle, and when the project closes.
- **`NavigationService`:** `search()` answers `{ results, indexing, contentSearch }`. Results are name matches as before, then content hits (`type: "content"`, with `line` and `snippet`) for queries of 3 characters or more, in the same scope, without repeating a file already listed. `searchRoots()` and `skipsFolder()` are shared with the builder.
- **`workbench-config.ts`:** `plugins.searchIndex` defaults to `"memory"`, and the site preset uses `"memory"`. Any value other than `"memory"`, `"disk"` or `"off"` is an error. It is also in `ctx.uiModes.searchIndex`.
- **`dispatch.ts` and `project-bundle.ts`:** create and start content search per project, feed it the watcher's changes, and close it with the project.
- **`components/search.js`:** shows content hits as file name and line, the matching line with the query in bold, and the path. While the first build runs it notes that some matches may be missing. It still accepts the older array answer.
- **`config/workbench.full.json`:** `"searchIndex": "memory"`.
- **Tests:**
  - New `content-search.test.js` covers:
    - ranking, snippets, folders
    - what is read and skipped
    - watcher changes and the full re-sync
    - off mode
    - the disk snapshot: saved outside the project, loaded, brought in line on restart; a corrupt one is ignored
    - the search answer: names first, then content, no file twice, scope applied
  - `workbench-config.test.js` covers the new option.

2026-12-01 — 0.4.11 — Workbench: a workspace opened from GitHub is a shallow, read-only copy, refreshed each time it is opened from GitHub again.

- **`GitHubCloner`:**
  - Clones with `--depth 1`, so it fetches the latest commit only.
  - Marks the clone with `.git/mde-read-only-clone.json`. The marker is inside `.git`, so it is never part of the project's files.
  - Opening a marked clone again refreshes it: `fetch --depth 1 origin`, then `reset --hard @{upstream}`. Tracked files end up as on the branch, and untracked ones (a reader's annotations, notes, reviews) are kept.
  - A refresh that fails (offline, the repository gone) opens the copy from its last refresh, with a warning.
  - A clone without the marker (made by hand, or by 0.4.10) is someone's own: it opens as it is, editable, and is never refreshed.
  - Outcomes: `cloned`, `refreshed`, `stale` (refresh failed), `reused` (someone's own clone).
  - `GitHubCloner.isReadOnly(dir)` looks up from a project folder to its clone for the marker.
- **`server/context.ts`:** a project in a read-only clone has the edit plugin off: no edit icon, and every write except annotations, notes, reviews and AI Assist is refused. This applies to that project alone; the others the Workbench serves keep the configured setting.
- **`POST /picker/github`:** also answers `readOnly`, and `warning` when the copy is stale.
- **Picker and project switcher:** the button reads "Open read-only" and shows "Fetching…" while it runs. A stale copy asks before opening.
- **`github-workspace.test.js`:** new tests for the marker (a folder anywhere in a marked clone is read-only; an unmarked clone is not), a refresh from a local origin repository (tracked file updated, untracked file kept, still one commit deep), and a stale copy opening with a warning.

2026-12-01 — 0.4.10 — Workbench: open a workspace from GitHub. The picker page and the header project switcher take `owner/repo`, a `github.com` URL, a `/tree/<branch>/<folder>` URL or `git@github.com:owner/repo.git`. The Workbench clones the repository and opens the project in it, the same way as opening a folder by path.

- **`src/services/GitHubWorkspace.ts` (new):** `GitHubReference.parse()` reads a reference into owner, repository, branch, folder in the repository, and protocol. Anything that is not a github.com repository is refused (400) before git runs; owner, repository, branch and folder are checked against strict patterns, so none can be taken as a git option or step outside the clone.
- **`GitHubCloner`:**
  - Clones into `<clones root>/<owner>/<repo>`, or `<repo>@<branch>` for a named branch.
  - The clones root is `<accessRoot>/github` when the Workbench configuration has an access root, so the clone is a project it allows. Otherwise it is `~/.mdex/clones`, which `MDEX_CLONES_DIR` overrides.
  - A repository already cloned there is opened as it is, never pulled.
  - Git runs with the person's own credentials and never prompts (`GIT_TERMINAL_PROMPT=0`). A clone that fails or takes longer than 5 minutes is an error.
  - A clone goes to a temporary folder and is renamed into place, so a failure leaves nothing behind.
- **`routes/picker.ts`:**
  - `POST /picker/github` `{ repository }` clones or finds the repository, then registers and opens the project like `/picker/open`. It answers `{ project, outcome: "cloned" | "reused", clone }`.
  - Errors answer as JSON with their status: 400 for a bad reference, 403 when not allowed, 404 for a missing folder, 409 when the clone folder is not a clone, 502 when git fails.
  - `GET /picker/projects` adds `canClone` and `clonesRoot`. A read-only site never clones, and neither does a configuration that names its `folders`.
- **`public/picker/`:** a new "Open from GitHub" section, shown when the server can clone.
- **`components/project-switcher.js`:** a new "From GitHub…" action.
- **`test/github-workspace.test.js` (new, offline):** covers which references are read and which are refused, the clone URL and folder, the clones root, a clone already in place opened as it is (including a folder in it), and the errors for a folder that is not a clone and for a folder the repository lacks.

2026-11-30 — 0.4.9 — Workbench: views load on first use; Types, Tags and Graph are the first (WB-33, section 5.9: "a registered view that is never opened is never loaded"). No behavior change intended, except that `views/concepts-view.js` is no longer loaded at startup. (The vendored Cytoscape is still a `<script>` in `index.html`, loaded at startup; loading it with the Graph view is a later step.)

- **`services/view-registry.js`:** a view may be declared without its module: `{ id, scheme, ids, title, load }`, where `load()` imports the module and its `VIEWS` holds the view with that id. Addresses resolve against the declaration; the module is imported the first time the view is opened, once (`loaded()`, `isLoaded()`); a failed load is forgotten, so the next open tries again; a module without the view is an error that names it. `ViewRegistry.shared` (`createShared()`, called by `app.js`) is the Workbench's one registry.
- **`services/shell-modules.js`:** the concepts contract is gone. `SHELL_LAZY_VIEWS` declares Types, Tags and Graph with one `import("../views/concepts-view.js")`; `ShellModules.loadViews` registers them.
- **`views/concepts-view.js`:** exports `VIEWS` (was `CONCEPT_VIEWS`) and needs no `init`; `loadTypesView`, `loadTagsView` and `loadGraphView` open through `ViewRegistry.shared`, so a caller that imports the module directly (a browser test) still works.
- **`view-registry.test.js`:** a lazily declared view resolves without loading, loads once on first open, is never loaded when never opened; a module without the view is an error; a failed load is tried again; `shell-modules.js` declares the three lazily and has no eager contract for them.

2026-11-30 — 0.4.8 — Workbench: the view contract, with Types, Tags and Graph as its first views (WB-33, section 5.9 item 3). No behavior change intended.

- **`services/view-host.js` (new, core):** `ViewHost`, the shell's side of the contract. A view is `{ id, scheme, ids?, title?, mount(host, context) }`; `mount` draws only inside `host` (the document panel) and returns a handle `{ title?, ready?, canReload?(), dispose?() }`. The context is all a view gets: `{ address, signal, isCurrent(), fetchJson(url), open(location), bindFileLinks(element) }`, with the signal and `isCurrent()` following the router. `ViewHost.show()` does the chrome every view repeated: the route and browser history, the breadcrumb, the right panel's details, the toolbar title (from the handle), the tree's selection, and the handle's `dispose` when the page is left.
- **`services/view-registry.js`:** a view either mounts (shown through the host attached with `attachHost`) or still opens by itself (`open(address, options)`). `show()` does either; `doc-viewer.js`'s `loadFile` uses it. Views are kept as registered, so a class instance keeps its methods; a missing priority counts as 0.
- **`views/concepts-view.js`:** Types and Tags are one class, `ConceptGroupsView`, Graph is `ConceptGraphView`; `CONCEPT_VIEWS` is what the shell registers. They reach nothing of the shell: no `document.getElementById`, router, history, breadcrumb, details or tree calls; the graph's elements are found inside its host, its diagram is the mount's own (no module-wide `_graphCy`) and destroyed by the handle's `dispose`, and a pending search is cleared when the page is left. `loadTypesView`, `loadTagsView` and `loadGraphView` remain, opening the view through the registry.
- **`services/shell-modules.js`:** the document viewer's contract attaches the `ViewHost`; the concepts contract needs only the registry and registers `CONCEPT_VIEWS`.
- **`families.json`:** `services/view-host.js` is in the shell.
- **`view-registry.test.js`:** a mounting view is shown through the host, and needs one; an opening view opens by itself; a class instance keeps its methods; Types, Tags and Graph mount and resolve from their addresses; `concepts-view.js` reaches nothing of the shell.

2026-11-30 — 0.4.7 — Workbench: the plugin views register in their families; the shell names no view (refactor step 3b). No behavior change intended with every family on.

- **`services/plugins.js`:** each plugin view registers itself when its module is applied: the App view (`app`) and prototypes (`prototype/<id>`) from the running application; Timeline, Current, Releases and a work item's detail (`__work-item__<kind>__<id>__`) from review; the annotations list (`__annotations__`) from annotations. Their `load…View` and `openWorkTreeItemDetail` bindings are no longer put on the shell.
- **`app.js`:** `openUnregisteredPluginView` is gone: `openAddress()` is Home, else the registry. The App, Timeline, Current, Releases, annotations-list and work-item bindings are gone; `app.js` names no view.
- **Git Issues:** the call to `loadGitIssuesView`, defined nowhere, is gone. `__git-issues__` never had a view and nothing navigates to it; opened by hand it is now an unknown location (the file view) instead of a script error.
- **With a family off:** its addresses are not registered, so they open as unknown locations (the file view answers not found) instead of a blank page.
- **`view-registry.test.js`:** the table of addresses and their expected views covers every registered view; `app.js` is checked to name no view at all (no `__name__`, `app`, `prototype/`, view loaders or work items).

2026-11-30 — 0.4.6 — Workbench: addresses and the view registry; the core views and Roles/Notes are registered views (refactor step 3a, WB-33 migration steps 1 and 2). No behavior change intended.

- **`services/address.js` (new, core):** `Address.parse()` reads the Workbench's location strings as addresses, `scheme:id#fragment`, unchanged: a path is `file:`, `__name__` and `app` are `view:name`, `__work-item__kind__id__` is `work-item:kind/id`, `prototype/x` is `prototype:x`, `roles:`, `entity:X` and `page:id#f` are their own schemes. A scheme has two characters at least, so `C:/x` is a file. URLs, history and saved tabs keep their strings. `Address.same()` compares two locations by scheme and id.
- **`services/view-registry.js` (new, core):** `ViewRegistry`: a view registers its scheme (and ids), a priority and `open(address, options)`; one view is the fallback. `find()` answers the registered view, `resolve()` falls back, `open()` shows the address.
- **Registered views:** the document viewer is the fallback file view (every address no other view shows: files, `entity:`, `page:`); Types, Tags and Graph register as `view:types|tags|graph` (`shell-modules.js`); Roles and Notes as `roles:` and `notes:` from their own plugin (`plugins.js`, engineering views); the retired Live addresses `entity-data:` and `use-case-run:` open Home (`app.js`). A family that is off registers nothing.
- **The shell names these views no more.** `doc-viewer.js`'s `loadFile` hands any address another view is registered for to that view (its `roles:`/`notes:` special case is gone), so a link or search result to `__types__` now opens Types instead of asking the server for a file. `app.js`: `reloadCurrentView` is `openAddress()`: Home, then the plugin views not registered yet (`openUnregisteredPluginView`, until step 3b), then the registry; the Types/Tags/Graph/Roles/Notes bindings are gone. The left panel's shortcuts carry `data-address` and open it through `openAddress`; `tree-nav.js` selects a shortcut by comparing addresses instead of a list of names.
- **Found:** `reloadCurrentView` called `loadGitIssuesView`, defined nowhere; nothing navigates to `__git-issues__`, so it never ran. Kept as it was in `openUnregisteredPluginView`; step 3b removes it with the review views.
- **`families.json`:** `services/address.js` and `services/view-registry.js` are in the shell.
- **`view-registry.test.js` (new):** the table of locations and their addresses; `Address.same`; the table of addresses and their expected views with today's registrations; priority, a view registered twice, two fallbacks; and that `app.js`, `doc-viewer.js` and `tree-nav.js` no longer name these views.
- **Not yet (section 5.9):** a registered view still loads with its family at startup, not on first use; views do not yet use `mount(host, context)`; NavigationService's dynamic sources are not providers yet.

2026-11-30 — 0.4.5 — Workbench: the two gaps in switching a family off are closed. With every family on, no behavior change intended, except that the review form now also reloads on navigation itself.

- **A family that is off cannot be opened by its URL.** `families.json` lists each family's HTML pages (`pages`: `index.html` for the shell, `entity-data.html` for the Entity Data window). `FamilySwitches.isPublicPathOff()` says whether a request path (`/x` or `/workbench/x`) names a page or client module of a family that is off; `dispatch.ts` answers such a request 404 before serving files, so neither it nor the runtime serves it. The Entity Data window with entity-data off, or a plugin's script with its family off, is now not found.
- **The review form follows navigation by itself.** `views/review.js` listens to the router's `workbench:navigate` and reloads the open page's answer while a review is open, so it works with the annotations family off. Annotations still reloads it when the live app's route changes (no navigation); on a navigation with both on, the form is filled twice with the same answer, and the page's diff is fetched once (its cache key is unchanged).
- **Tests:** `plugin-boundary.test.js`: every page in `public/workbench/` belongs to a family and every listed page exists; the manifest reports a page in two families. `family-switches.test.js`: the pages and scripts of a family that is off are not served (also under `/workbench/` and escaped), the core's page and a family that is on are.

2026-11-30 — 0.4.4 — Workbench: each plugin family can be switched off, client and server (refactor step 4). With every family on (the default), no behavior change intended.

- **`workbench.config.json` `"families"`:** `{ "review": false, … }` switches a plugin family (`families.json`) off; true or absent leaves it on. The core (`shell`) cannot be switched off; an unknown family, a value that is not a boolean, or the core switched off is an error in the file. `"aiAssist": "off"` and `"families": { "ai-assist": false }` are one switch. The `site` preset does not change the families. `config/workbench.full.json` lists every family as on.
- **`families.ts`:** `FamilySwitches`: which families are on, read from the configuration, and what `/api/families` answers (each family's id, class, label, client modules and whether it is on). It is on the context as `ctx.families`.
- **Server:** `FamilyServerPlugins` builds only the families that are on, from one list (`FAMILY_SERVER_PLUGINS`); its `runningApp` is null when that family is off. `plugins.ts` builds only the runtime plugins whose family is on (annotations with notes; design and diagram pages for the engineering views). A family that is off answers its paths as any unknown path. New core route: `/api/families`.
- **Client:** `services/families.js` (`ClientFamilies`, core) reads `/api/families` before any module loads, and marks `<body data-families-off="…">`. The plugin loaders in `services/plugins.js` skip the modules of a family that is off (review and work-tree together). `app.js` writes back only what a module handed back (`handedBack`): every binding of a family that is off keeps its no-op default, and a seeded lazy wrapper is never copied into the binding it wraps (it would call itself). `reviewState` starts as a state with no review open. When `/api/families` cannot be read, every family is on.
- **Across families:** review reads the open page's path from annotations when that family is on and from the router when not; annotations reads the live app's frame from the running application when that family is on and nothing when not.
- **Chrome:** `index.html` tags each plugin family's chrome `data-family="<id>"`: the review picker, review header bar, Work section and page review (review); the AI Assist toggle and panel (ai-assist); the System tab (engineering-views); the Live button (entity-data). Annotations' chrome keeps its `data-annotations-ui`. `style.css` hides a family's chrome when it is off.
- **Tests:** `family-switches.test.js` (new): every family on by default; `false` switches one off; the core, an unknown family and a non-boolean are refused; the AI Assist switches are one; the preset leaves families alone; `/api/families`; a family that is off builds no server plugin. `plugin-boundary.test.js`: every `data-family` names a plugin family and `style.css` hides each; every family with a server module is in the registry's switchable list.
- **Not yet switchable:** `entity-data.html` (the Entity Data window) is still served when its family is off: only the Live button that opens it is hidden. With annotations off, the review form no longer follows navigation by itself (annotations' render loop is what reloads it). Both closed in 0.4.5.

2026-11-30 — 0.4.3 — Workbench: the shell loads its own modules; the client plugin list holds plugins only (refactor step 3). No behavior change intended.

- **`public/workbench/services/shell-modules.js` (new):** the contracts for the nine core modules (theme, layout controls, object links and Mermaid, tree, file details, search, UI modes, document viewer, Types/Tags/Graph views), and `ShellModules`, which loads them. Where a core module uses something a plugin supplies (plan-impact's badges, page-spec's panel inventory, the System tab's record, AI Assist's context), its deps hold a late-bound wrapper, `ShellModules.optional()`: the plugin's function once it is on the shell, a neutral value (`""`, `null`, nothing) until then or without the plugin. The core no longer needs any plugin to be loaded.
- **`services/plugins.js`:** the nine core contracts are gone; it lists plugin modules only.
- **`app.js`:** each loading phase loads the shell's modules first, then the plugins. The load order changes: theme, layout controls, object links, tree, file details, search and UI modes now load before AI Assist, the System tab, plan-impact and the pull-request package; the document viewer and Types/Tags/Graph views before every view plugin. The tree and document viewer call plan-impact, page-spec, the System tab and AI Assist through the late-bound wrappers, so they get the same functions as before.
- **`families.json`:** `services/shell-modules.js` is in the shell family.
- **`plugin-boundary.test.js`:** the last debt list is gone. Two rules replace it: `services/plugins.js` lists plugin modules only, and `services/shell-modules.js` lists core modules only.

2026-11-30 — 0.4.2 — Workbench: the core dispatcher serves only core routes (refactor step 2). No behavior change intended.

- **`src/server/family-plugins/`:** each plugin family's server half that needs no model is a class behind one contract, `FamilyServerPlugin` (`server-plugin.ts`): `AiAssistServerPlugin` (`/ai/*`), `ReviewServerPlugin` (`/api/reviews*` and `/api/vcs/*`), `RunningAppServerPlugin` (`/api/app-run*`) and `AnnotationsServerPlugin` (`/api/annotation*`, without notes). The core offers each only its context and `FileService` (`CoreServices`). `FamilyServerPlugins` (`index.ts`) holds them in order and offers each request to them in turn.
- **`dispatch.ts`:** no longer imports the AI, review, version-control, application-run or annotation routes and services. It builds `FamilyServerPlugins` and tries it where those five route groups were: after the core's metadata routes, before its navigation and file routes. The version-control routes are now tried before the application-run routes; their paths are disjoint, so no request is answered differently. `handleDesignRequest.appRun` is still exposed.
- **`families.ts`:** `FamilyId`, the family ids as a const object, and `serverModule`, each family's module in `family-plugins/`. `families.json` lists `serverModule` for the four families that have one.
- **`plugin-boundary.test.js`:** the core-dispatcher debt list is gone and the rule is now a plain test: `dispatch.ts` imports only core routes. New: `FamilyId` matches the manifest; every file in `family-plugins/` is a listed server module or the contract and registry; a family server module imports only its own family's routes or the core's; the registry imports no routes. One debt list remains: the nine core modules still listed as plugins in `services/plugins.js`.

2026-11-30 — 0.4.1 — Workbench: the core/plugin boundary is defined (branch `workbench-core-plugins`, step 1 of the refactor). No behavior change.

- **`src/workbench/families.json`:** one manifest of seven families, each with a class (`core`, `plugin` or `method-plugin`), its client modules, its server routes and server plugins, and its switch. Shell and navigation is core; Annotations, Review and change management, and AI Assist are plugins; Running application, Design and engineering views, and Entity data window are method plugins (they need the MDE method and model).
- **`src/server/families.ts`:** `FamilyManifest` reads the manifest and answers which family owns a client module, route or server plugin. Nothing in the running Workbench uses it yet.
- **`test/plugin-boundary.test.js`:** every client module, route file and server plugin belongs to exactly one family; the core never imports a plugin module; a plugin imports only the core or its own family. Two rules not yet met are held as debt lists that can only shrink: nine core modules are still listed as plugins in `services/plugins.js`, and the core dispatcher still serves the AI, annotation, review, version-control and application-run routes.
- The plan is `work/workbench enhancements.md`, sections 3.1 and 5.9.

2026-11-16 — 0.4.0 — The acceptance probe, and counts from the test runners' own output (Method 0.5.0).

- **`probe.mjs` and `mde probe`:** the running application checked against its requirements, from outside. From `deriveAuthorization` (the use cases and roles alone, no design needed), for every operation: exposed in the application's operations map; each role let through (anything but 401, 403 or a 5xx) or refused (403) as the use cases grant; an anonymous caller refused (401); every 4xx of one JSON shape. Calls carry an empty body and an unknown id. Routes from `{api}/__mde/operations` or `mde-probe.json`; a session per role from `{api}/__mde/session` or the file's login recipe. Report: `evidence/probe/authorization.md`.
- **`mde verify` runs the probe** after the tests. A probe that runs is counted: a failure fails the verdict. When the application is not running or exposes no operations map, it is shown as not run, not counted. A new group, "Acceptance probe", on the Testing Target.
- **`MDE_RESULTS_DIR`:** `mde verify` empties `evidence/tests/runs/latest/` and passes it to `mde:build` and `mde:test`. **`native-results.mjs`** reads TRX, Cobertura and LCOV from it; `testCounts` counts TRX suites and JSON reports from it first, marked as this run's; `analyzeCodeCoverage` computes coverage from its raw Cobertura and LCOV first; `latestReport` takes a Cucumber report from it first. The tests row says whether its counts come from this run's runner output or are reported by the application.
- **Tests:** `probe-and-native-results.test.js`: the expectations from the requirements; an application enforcing the grants passes; one with no authorization fails, naming what was let through; a missing operation fails and no operations map is "not run"; `mde-probe.json`'s login recipe; TRX, Cobertura and LCOV parsing; this run's folder counted first and marked fresh.

2026-11-13 — 0.3.235 — `mde init`: the agent instructions follow Method 0.4.

- `app-scaffold.mjs`: the `AGENTS.md` and `CLAUDE.md` `mde init` writes said to run `mde verify --current` each time a Target's output changes, until it passes: the per-edit loop Method 0.3.166 and 0.4.0 retired. They now say what the Method does: verify when a piece of work is done, fix everything, run once more, and a failure left after one fix is a Finding.

2026-11-13 — 0.3.234 — Tests follow Method 0.4.1: a Feature's promise is proven once.

- `features.test.js`: the Features check reports a promise short once per Feature, on any of the objects that apply it; one object's proof stands for the others (Method 0.4.1, `verification/steps.mjs`).

2026-11-13 — 0.3.233 — `mde verify`: the interaction diagram is optional (Method 0.4.0).

- `evidence-facts.mjs`: the architecture's interaction diagram (`specs/architecture/diagrams/interactions.md`) is required only when it exists, and then checked current like the others; the architecture diagram stays required. The Method 0.4.0 draws one only where a flow is not plain from the architecture diagram.

2026-10-30 — 0.3.232 — Workbench: Garden theme, link previews and stacked pages, after Quartz.

- `themes/garden.css`: a new Garden theme (Theme → Garden), after Quartz's look (MIT): one quiet background for the header, panels and page, panels without borders, a slate accent, Schibsted Grotesk / Source Sans 3 / IBM Plex Mono (loaded from Google Fonts only while Garden is chosen; system faces offline), the page in one centred 780px column (its right edge drags wider), internal links as highlighted chips, lighter tables and code. Follows the system's light or dark setting; in dark it keeps the default dark status and diff colours.
- `components/link-preview.js`: resting the pointer on a page link in the document shows that page in a scrollable card beside it, opened at the heading the link names. Not on touch screens or windows under 800px.
- `components/page-stack.js`: stacked pages, turned on with the ⫼ button in the document's toolbar (remembered in this browser). A link opens its page in a pane to the right; a link in a pane closes the panes after it first; covered panes collapse to a spine with their title. The document stays the first pane and the one the right panel, annotations and editing follow; a pane's ⤢ makes it the document. Any other navigation closes the panes. Off under 800px and while annotating or suggesting.
- `components/page-render.js`: renders a page outside `#doc` (previews, panes) with the same link resolution, anchors, object links and diagrams. `style.css`'s core document rules now match `:is(#doc, .doc-render)` (same specificity), so those pages are styled like the document.
- `views/doc-viewer.js` exports `bindMarkdownRelativeLinks`, `bindAnchorLinks` and a new `findHeading` (split from `scrollToHeading`).

2026-10-29 — 0.3.231 — Controlled is retired into Guided (Method 0.3.165).

- `evidence-outline.mjs`: a Goal (or Current Work) that names `controlled` reads as Guided; a Strategy's `verification` is `optional` or `staged`, and an older Method's `delayed` and `immediate` read as `staged`.
- `update-app.mjs`: rewrites `strategy: controlled` in `work/goal.md`, and the Controlled links in it and in `work/current/README.md`, to Guided.
- `app-scaffold.mjs`: `--strategy strong` or `controlled` picks Guided; the Strategy line offers Prototype or Guided.
- Tests: the scaffold and update tests expect the two Strategies, with a new one for the Controlled rewrite.

2026-10-27 — 0.3.230 — The agent's commands are not unknown to the CLI.

- `mde proceed`, `mde go`, `mde audit`, `mde review` and `mde release` are said to the agent, which carries them out from `method/commands/<name>.md`; no tool runs them. Run in a shell, the CLI answered `unknown command`, and an agent took it for a missing feature (samples/hr-dot-net: "mde proceed is unavailable in the installed MDE CLI"). It now says the command is the agent's, the page to read, and that only `mde verify` and `mde update` are also tools; exit 0.

2026-10-27 — 0.3.229 — A new application's AGENTS.md names `mde go` (Method 0.3.158).

- `app-scaffold.mjs`: the commands listed in `AGENTS.md` include `mde go`.

2026-10-27 — 0.3.228 — A Check is not failed by another Target's row.

- `evidence-outline.mjs` (`evidenceBoard`): a Check is judged by its own Target's rows, then its scenarios, then its own result this run, and only last by a row of the title it names in another Target. The requirements' `business-requirements-use-case/use-cases-real` names "Use cases", which is the application design's row (use cases and the Authorization they derive): once Design was in progress that row ran and failed for want of `specs/design/authorization.json`, and the requirements Check failed with it, its own passing result unread, so `mde verify --current` kept Requirements failed "same as the last run" while `mde check` passed it (samples/hr-rust-loco, finding F-001).
- Test: `evidence-view.test.js`.

2026-10-27 — 0.3.227 — Executable workflows are on hold (Method 0.3.157).

- Taken out with the Feature: `process-facts.mjs` and its facts in `check-facts.mjs`, the process engine's grants in `authorization.mjs`, `bpmn-moddle`, and `process-checks.test.js` with its fixture. Kept on the `bpmn-process-mode` branch.
- Kept: 0.3.223 (a use case's operations read from its steps), 0.3.225 and 0.3.226 (verify's evidence board).

2026-10-22 — 0.3.226 — A Check reads its own Target's row.

- `evidence-outline.mjs` (`evidenceBoard`): a Check's measured row is looked up in its own Target first. Several Targets have a row of the same title (OKF compliance: `okf-requirements`, `okf-architecture`, `okf-design`), and the board's lookup by title kept only one of them, so `okf-compliance/okf-architecture` read another Target's row: passed in the detailed report, missing in the summary, and verify Partial (samples/insurance, finding F-005).
- Test: `evidence-view.test.js`.

2026-10-22 — 0.3.225 — A Check is shown by its own result when its rows are not on the board.

- `evidence-outline.mjs` (`evidenceBoard`): a Target's Check whose rows are not on the board (the row it measures belongs to a Target not kept yet, or it measures none) takes its own result this run (`verify.mjs` gives the Features' results as `outline.checkResults`), instead of staying not run. `business-requirements-use-case/use-cases-real` measures the application design's Use cases row, so an application still in Requirements had it passed in the detailed report and not run in the summary, and verify returned Partial (samples/insurance, finding F-002). The Executable workflow Feature's checks, which measure no row, are not applicable where there is no executable workflow, and shown by their result where there is. The claim's witness says "its own check".
- Test: `evidence-view.test.js`.

2026-10-22 — 0.3.224 — The facts and grants of executable workflows (Method 0.3.155).

- `process-facts.mjs` (new): the requirements' workflows (an executable one's steps, each a person's, the system's or a wait, its outcomes and trigger), and the design's processes (each `design.json` `processes` entry, its BPMN parsed with `bpmn-moddle`, the parser the engine uses: flow nodes, flows, messages, timers, what did not parse). `check-facts.mjs` gives them to the checks (`requirements.workflows`, `design.processes`).
- `authorization.mjs`: the process engine's role, `processEngine`, is granted what the design's processes do: the operations their service tasks name, and the work items, links and assignments of their user tasks; and listed among the roles.
- `bpmn-moddle` is a dependency (npm install in tools/).
- Test: `process-checks.test.js`, a project whose process realizes its workflow, then broken one way at a time, and the engine's grants.

2026-10-21 — 0.3.223 — A use case's operations are read from its steps.

- `authorization.mjs` (`readUseCase`): the operations a use case invokes are read from the operation lines beneath each step of its Flow and each alternative, as the Method's enhanced use case writes them (method/targets/requirements/business-requirements.md: "Invoked Entity Operations is not written … it is read from them"), and from an `## Invoked Entity Operations` section where an older use case still has one; an operation named more than once is invoked once. Before, only that section was read, so an enhanced use case invoked nothing: verify reported its operations unused (`business-requirements-entity/operations-used`) and the use case as invoking no operation (`business-requirements-use-case/use-cases-real`), and the derived Authorization granted nothing for it (samples/insurance, finding F-001). Authorization, the coverage report and the specs checks all read through it.

2026-10-21 — 0.3.222 — The tools run from their source; nothing is built to start.

- `bin/mde.mjs` runs `src/` in a checkout of the mde repository (Node strips the TypeScript), and `dist/` only in an installed package. Running from source, the Method is `mde/method` itself: there is no copy to go stale (the cause of the earlier Method downgrade).
- `prepare` no longer builds: `npm ci` installs, and nothing more. `prepack` builds `dist/`, for publishing.
- The tools import `@ai-mde/runtime` from its source too (its `exports` name `src/` in the mdex repository), so they never run a stale runtime build.
- `render.yaml`: installing is the build.

2026-10-21 — 0.3.221 — A Render Blueprint for the read-only Workbench.

- `render.yaml` (repository root): the read-only Workbench as a Render web service. Render clones only this repository, but the tools depend on the runtime by path (`file:../../mdex/packages/runtime`), so its build clones mdex beside it and installs it (building @ai-mde/auth, @ai-mde/help and @ai-mde/runtime), then installs the tools (whose `prepare` builds them). It starts `mde workbench ../.. --site --host 0.0.0.0 --port $PORT`. Render's builds had failed at the tools' typecheck (`Cannot find type definition file for 'node'`): the build command ran no install, and an install could not have resolved the runtime's path.

2026-10-20 — 0.3.220 — An operation's title and description are its own design.

- `design-model.mjs`: an operation's `title` and `description` (the meaning the design carries, which online help shows) are read as the operation's own design, like its `inputs` and `enforces`, not as Features it applies. The catalog check (`designs-use-catalog`) reported them as unknown Features once a design gave its operations titles (HR-Prototypex).

2026-10-20 — 0.3.219 — The user guide's page sections, for the Method's check.

- `check-facts.mjs`: the facts carry the user guide's sections by anchor (`app.userGuide`), for `guide-page-sections` (Method 0.3.151).

2026-10-20 — 0.3.218 — The Workbench follows the runtime's rules for where the runtime is.

- **Start no longer gives the app the Workbench's address as its runtime** (`AppRunService.runEnv`, `routes/app-run.ts`). The app's scripts get the project's `.env` as it is, and `MDE_PROJECT`. Before, `MDE_RUNTIME_URL` was set to the Workbench itself, so HR-Prototypex's `mde:start` started its runtime on `127.0.0.1:3091`, beside the Workbench's `0.0.0.0:3091`, and Windows sent `127.0.0.1` requests to the runtime: the Workbench answered `Not found`.
- **The Workbench's runtime** (`app-runtime.ts`) is at the `.env`'s `MDE_RUNTIME_URL`, else `MDE_RUNTIME_PORT`, else 3092, as the runtime and the app's pages have it. It is no longer on a free port of the Workbench's choosing.
- Tests: each test process has a runtime port of its own (`test/support/runtime-port.mjs`, preloaded), and each `makeTestApp` fixture has one in its `.env`, so fixtures never meet on one runtime.

2026-10-20 — 0.3.217 — The concepts a Feature contributes are requirement entities to the tools (HR-Prototypex F-010).

- `contributed-concepts.mjs`: each concept a capability's Features contribute (and those of the Features they use), with the Feature's attributes, relationships and operations, the capability's extensions and the rules its `### Extends <Concept>` links.
- `mde authorization` (`authorization.mjs`): a use case's `## Invoked Entity Operations` may name a concept by its Feature's file; its grants are derived like an entity's, and its operations are the Feature's.
- `check-facts.mjs`: the facts carry the concepts (`requirements.concepts`) and the rules each extension links, for the Method's checks (0.3.149).

2026-10-19 — 0.3.216 — The design checks read the concepts a Feature contributes.

- `features-check.mjs`: a capability's overview `## Features` is read as Features applied to the capability (`kind: capability`); its `### Extends <Concept>` parts are not Features, and `conceptExtensions` reads the attributes they add.
- `check-facts.mjs`: the facts carry the Features that contribute concepts (their concepts, uses, events), each capability's extensions, and the Method's version, for the Method's `design-contributed` check (Method 0.3.147).

2026-10-18 — 0.3.215 — The Review theme's document column can be resized.

- The Review theme held the document to an 880px column, too narrow for a wide diagram. Its right edge now drags it wider or narrower (from 480px to the panel's width), centred; the width is remembered, and a double-click on the edge goes back to 880px (`layout-controls.js` `initDocWidthResize`, `--doc-max-w`). The other themes have no maximum width, and the edge does nothing there.

2026-10-18 — 0.3.214 — update-app never takes an application back to an older Method.

- **The bug:** `mde update-app` replaced an application's Method with whatever the installed MDE carried, even an older one, and committed it as an update. HR-Prototypex went from 0.3.138 back to 0.3.135 ("MDE method update: 0.3.138 -> 0.3.135"), losing the scenario coverage entries, because the installed MDE's Method copy (`mde/tools/method`) was only as new as its last `npm run build`.
- **Now it refuses** (`update-app.mjs`):
  - **An older Method:** when the installed Method is older than the application's, it stops with both versions, writing nothing, in a dry run too. `--allow-downgrade` goes back on purpose. Versions compare by x.y.z, numerically; a local suffix (`+design-json.4`) is not compared.
  - **A stale copy:** when MDE runs from a build of a source checkout (an `npm link`ed `mde/tools`) and its Method copy's version is not the source's (`mde/method`), it stops and says to run `npm run build` first (`paths.mjs` `sourceMethodDir`).

2026-10-18 — 0.3.213 — The Workbench's bypass reaches a runtime with logins.

- The runtime (`@ai-mde/runtime` 0.4.0) authenticates its callers with `@ai-mde/auth`: with `AUTH_MODE=local` users log in, and the development bypass is honoured only with the token the runtime writes at start, `.runtime-token` beside its log. When the Workbench forwards a request carrying the bypass, it now sends that token instead of `1` (`app-runtime.ts`), so the profile popover's "bypass authorization" keeps working against a runtime with logins. A runtime without logins (`AUTH_MODE=none`) accepts either.

2026-10-17 — 0.3.212 — The runtime lives in the mdex monorepo.

- `mdex` is now a monorepo: the runtime is `packages/runtime` (`@ai-mde/runtime`, the only package published), beside the applications that run on it (`apps/hr-prototypex`). The tools depend on `file:../../mdex/packages/runtime`.

2026-10-17 — 0.3.211 — The runtime is its own package, `@ai-mde/runtime`.

- **The MDE runtime moved out of the tools** into its own repository, `mdex` (a sibling of `mde`), as the package `@ai-mde/runtime`, with its history (`git subtree split`). It ships compiled JS and types, exported by boundary: `/meta`, `/engine`, `/store`, `/api`, `/server`, `/json-schema`, `/model-types`.
- **The tools depend on it** (`file:../../mdex` while local) and import it only by those names: the Workbench, the CLI (`mde runtime`, the checks' JSON Schema validator), and the scripts. `src/runtime/` is gone.
- **The runtime no longer reaches into the tools.** The Method folder is an option (`methodDir`), which the tools pass (the Method they ship), after the application's own Method copy.
- **The runtime's contract scenarios** run the Workbench, so they stay with the tools (`src/workbench/test/runtime-contract/`), now checking the Workbench and the package together. The runtime's own tests moved with it.
- After changing the runtime, build it in `mdex` (`npm run build`, or `npm run watch`).

2026-10-17 — 0.3.210 — The runtime loads the application's module, `app/backend/app.ts`.

- `loadApplication` imports `app/backend/app.ts` (or `.js`, `.mjs`) when there is one, and takes each entity's Entity Class from its `entityClasses`. A name the design does not have is a problem in the model. The per-file `app/classes/<Entity>.ts` still loads, for an entity the module does not give (`appModuleFile` is exported).
- A module is imported as it is now: its URL names its modification time, so the Workbench, which reloads the model when files change, picks up an edited `app.ts`.

2026-10-17 — 0.3.209 — Optimistic concurrency, enforced by the write; JSON transactions one at a time.

- **The write itself checks the version** (`optimistic-concurrency`). The Feature tells the store which version the write expects: the one the client sent, else the one the engine read.
  - **PostgreSQL:** the update is one statement, `UPDATE … SET … WHERE <key> = $1 AND <version> = $2`. When no row matches, someone else wrote first: 409 `conflict`, and the transaction rolls back. Before, the version was compared in a read before the write, so two simultaneous writers from one version could both succeed.
  - **JSON:** the store compares and writes in one step.
  - On PostgreSQL, an entity that applies the Feature without a version column in its table can't be updated: the write fails, naming the missing column, instead of the check silently never happening.
- **The JSON store runs transactions one at a time.** Before, a second request arriving during the first was taken as a nested transaction of the first, and a refused request's rollback could undo the other's committed change. Now each request's transaction waits for the one before it, and only a transaction in the same call chain joins another, as a savepoint.

2026-10-17 — 0.3.208 — Log levels: `MDE_LOG_LEVEL`.

- **The runtime's log has levels**, set by `MDE_LOG_LEVEL` in the application's `.env`: `error`, `warn`, `info` (the default), or `debug`. An unknown level is an error, not ignored. Each line names its level (`… [id] INFO http → GET /api/Employee`).
  - `error`: faults.
  - `warn`: refusals, with code and rule.
  - `info`: requests and answers.
  - `debug`: the engine. That means each operation run, each record written or removed (with who, and the role), and each rule checked and whether it held (`rule employment-interval (constraint) on Employee.update: holds`).
- `mde runtime` reads the level at start and prints it with its address.

2026-10-17 — 0.3.207 — The Workbench is a client of the application's runtime.

- **One runtime per application, and the Workbench uses it** ([app-runtime.ts](src/workbench/src/server/app-runtime.ts)). Every request about records goes to the application's runtime (`mde runtime`): an entity's records and operations, a record's history, running a use case. That covers the live data view, the System tab, and the use case walkthrough. The Workbench no longer seeds or writes records itself, so it and the application's pages see the same data, and the runtime keeps the one log (`app/logs/runtime.log`). The model and design data are still read in the Workbench.
- **The Workbench starts the application's runtime when nothing answers.** A project whose `.env` names `MDE_RUNTIME_URL` or `MDE_RUNTIME_PORT` gets its runtime there, where its pages find it too, and one already running (from `npm run mde:start`) is used as it is. A project that names none gets a free port. The runtime gets the Workbench's configured data, seed, log and spec folders (`MDE_RUNTIME_PATHS`), and is stopped when the Workbench closes the project. Its output goes to `runtime-server.log`, beside its log.
- `mde runtime` serves until stopped; `/health` names the project it serves.

2026-10-17 — 0.3.206 — `mde runtime`: the runtime on its own port; a PostgreSQL store.

- **`mde runtime [project] [--port <n>] [--host <h>]`** ([runtime/server.ts](src/runtime/server.ts)) runs one application's runtime on its own port, with no Workbench. The port is `--port`, else `MDE_RUNTIME_PORT`, else 3092.
  - The model comes from `loadApplication`, and the records from the store `.env` names.
  - It serves the same API: `/api/<entity>`, `/model`, `/use-cases`, `/capabilities`, `/history`.
  - `GET /health` reports the model source, the persistence, and the number of entities.
  - Local origins may call it from a browser (`MDE_RUNTIME_ORIGINS` overrides), and its log is `app/logs/runtime.log`.
- **The PostgreSQL store** ([postgres-store.ts](src/runtime/src/store/postgres-store.ts)), with `MDE_PERSISTENCE=postgres` in the project's `.env`. It connects with `DATABASE_URL`, or the `DB_*` settings.
  - The records live in the application's own tables and columns, as its design names them.
  - It writes only the columns a table has.
  - Dates come out as `YYYY-MM-DD` and numbers as numbers.
  - One database transaction per change, with nested ones as savepoints.
  - History goes to `mde_history`, created the first time it is needed.
  - It never creates or seeds the application's tables: migrations and seeds are the application's.
  - `MDE_PERSISTENCE` used to accept only `json`.
- **Each project's `.env` chooses its runtime settings** (`runtimeEnvironmentOf`), in the Workbench too. Before, the Workbench used only its own process environment for `MDE_PERSISTENCE` and `DATABASE_URL`.
- The Server source check accepts `SERVER_SOURCE=runtime` for an application with its own backend (Method 0.3.134).

2026-10-17 — 0.3.205 — One runtime API, `/api`, for every client.

- **`/data/<Entity>` is removed.** `/api/<Entity>[/<id>]` reads (each record with its `_labels`), creates, updates and deletes, and `/api/<Entity>/<operation>` runs an operation. An application's pages and the Workbench use the same API: the Workbench's live data view, its System tab and its use case walkthrough now call `/api`.
- Contract scenarios: C20 ("`/api` behaves as `/data`") is gone; the rest call `/api`.

2026-10-17 — 0.3.204 — The runtime's lines go to its own log alone.

- The runtime's requests, operations and refusals are written to `app/logs/runtime.log` only. Before, when the Workbench's logs were on, they also went to the Workbench's access log (`logs/workbench.log`), mixed with the Workbench's own lines.

2026-10-17 — 0.3.203 — The runtime always keeps its log.

- **`app/logs/runtime.log`** (beside the application's data) receives every runtime request, operation, and refusal, whether or not the Workbench's logs are on. Before, with logs off, the runtime's lines went only to the console. When the Workbench's access log is on, the lines go to both.
- **Each refusal is logged** with its status, code, and rule (`refused 422 business-rule rule=assignment-commitment: …`).

2026-10-17 — 0.3.202 — Entity Classes, by their Method name.

- The runtime calls App Classes Entity Classes, as the Method now does (0.3.131). The renames are `entityClasses` on the entity map, `loadApplication`'s `entityClassDir` option, `entityClassFolder`, and the messages; the folder is still `app/classes/<Entity>.ts`.

2026-10-17 — 0.3.201 — The runtime enforces the design's rules, runs App Classes, and realizes Features.

- **Rules** (engine): one evaluation for every kind. `precondition` and `code` rules run for the operations that enforce them; `constraint` and `unique` rules hold on every change. A `code` rule with a `method` is decided by its App Class function, which may refuse with its own message. An operation may enforce a rule evaluated on another entity. A broken rule is refused with the operation's designed refusal (status and code), naming the rule.
- **Conditions** compare: `less`, `atMost`, `greater`, `atLeast`, with a `value` or another attribute (`field`).
- **Standard errors:** every refusal has its code (`invalid-input`, `forbidden`, `not-found`, `conflict`, `duplicate`, `business-rule`, `immutable`) and, for a rule, the rule. The HTTP body is `{ code, message, rule, error, violations }`, so `error` is kept for older clients. A broken rule was 400; it is now 422 `business-rule`, or the design's refusal.
- **App Classes:** `loadApplication` loads `app/classes/<Entity>.ts|.js|.mjs`. A rule naming a function its App Class does not export does not load.
- **Features:** an entity's Features are the catalog's entity defaults plus its design's, by canonical id (aliases resolved through the Method's Feature catalog). Each entity, and the model for the application's defaults, says in `realization` which the runtime realizes and which it does not.
  - Hooks are async, read the store, and may refuse.
  - New realizations: optimistic concurrency (version, stale writes refused), soft delete (kept and deactivated, out of lists), immutable record, and the design word `unique`.
  - The engine itself realizes the state machine, aggregate transactions, role-based access, standard errors, partial update, restricted delete, last-write-wins, and the storage Features.
- The Workbench's design view names how each rule is evaluated: the conditions, `unique` and its attributes, or the App Class function.
- HR-prototype: all seven of its rules now run on the runtime, six as conditions and the assignment commitment as an App Class.

2026-10-17 — 0.3.200 — The runtime's meta component, and the Workbench runs on it.

- **The meta component has its own folder and boundary**: `runtime/src/meta/` and `runtime/meta.ts`, which replaces `runtime/meta-model.ts`.
  - It holds the design loader (`model.ts`), the rule conditions, the Authorization reader, the relationships references imply (`relationships.ts`) and Feature contributions (`features.ts`), all moved out of the requirement readers.
  - The requirement readers move to `src/meta/requirements/`.
- **`loadApplication(specsDir)`** is the one entry point. It loads the design when the application has one, and the requirements when it has none yet, and says which (`source`). An invalid design does not load; it is not passed over for the requirements.
- **The Workbench loads its model through `loadApplication`** ([model-context.ts](src/workbench/src/server/model-context.ts)), and logs whether the model came from the design or the requirements. An application with a design (HR-prototype) now runs from it:
  - references by relationship name;
  - roles with their titles;
  - the design's rules.

  Other applications have no design yet and still load from their requirements. An application whose design is in the older form (proServices, professional, serviceProvider) no longer opens until its design is regenerated (Method 0.3.127).
- **The seed matches a field by the column the design stores it in**, in any spelling: `clientId` or `client_id` fills `deliversWorkFor`, stored in `client_id`. An application's database seed loads into the Workbench unchanged. HR-prototype's seed now loads all 12 records, the review's reviewer included. Each attribute in the model carries its `column`.
- **The Workbench's design view shows the compiled meaning:**
  - entity titles and descriptions;
  - attribute titles, descriptions, business types and enum values;
  - a Rules table (statement, entity, how it is evaluated, message), with enforced rules named by title;
  - use case titles, goals, steps and alternatives;
  - page titles.

2026-10-16 — 0.3.199 — The model loader marks a key required, as before.

- `loadModel` marks every non-nullable attribute required, the primary key included, as the requirement readers did. Compared on HR-prototype, the two loaders now agree on entities, attribute types, operations, labels, the parent side of relationships, authorization, descriptions, and use case goals and flows. Where they still differ, the design is the more exact one:
  - references are named by their relationship (`assesses`, `reviewedBy`, `belongsTo`, `assigns`, `deliversWorkFor`), where the readers named them after the entity and so lost PerformanceReview's reviewer;
  - use case actors are role ids, with their titles in the roles.

2026-10-16 — 0.3.198 — The runtime's meta component: the model from the design alone.

- **`loadModel(specsDir)`** ([model.ts](src/runtime/src/meta-model/model.ts), exported by `runtime/meta-model.ts`) reads the application's model from `specs/design` only: each capability's `design.json` and the Authorization. No requirement is read. It gives `{ entities, useCases, rules, pages, roles, capabilities, files }`, with entities in the form the engine runs:
  - attribute types, enum values, required, defaults and labels;
  - references by relationship name;
  - states and transitions;
  - operations;
  - rules, with `precondition` and `constraint` evaluated by the engine, and `code` kept for clients;
  - the design as written (`design`), for the Workbench and `/meta`.
- **An invalid design does not load.** Each file is validated against the Method's schema (the application's Method copy, else the shipped one). A reference to something not designed, or anything designed twice, is a problem too. `ModelError` lists every problem with its file.
- **One JSON Schema validator** ([json-schema.js](src/runtime/json-schema.js)), used by both the model loader and the checks (`check-facts.mjs` re-exports it). A design the checks call valid is one the runtime loads.
- **The engine checks an operation's preconditions on create and update too.** Before, only transitions and custom operations ran them, so a design's precondition on `create` was not enforced.
- **`mde authorization` writes `roles`:** each role's title, description (frontmatter `description`, else the Purpose's first paragraph) and `reads: all`, from the Role specs (Method 0.3.127). The runtime's `applyAuthorizationFile` skips `roles`.
- Not yet used by the Workbench or the HTTP layer: they move to `loadModel` once the sample's design carries the new fields.

2026-10-16 — 0.3.197 — Validation and facts for the design that carries meaning.

- **The JSON Schema validator** used by the checks ([check-facts.mjs](src/cli/check-facts.mjs)) also understands `anyOf`, `not`, `if`/`then`/`else`, `propertyNames`, `minLength`, and a list of types, which the Method 0.3.127 design schema uses (an enum attribute must have values; a rule's kind decides its conditions; rule ids are checked).
- **The requirements' facts** give each entity's attribute business types, with an enum's values, read as the runtime reads them, for the `design-meaning` check.

2026-10-16 — 0.3.196 — A failing `mde verify` says who fixes it.

- **`mde verify` from a terminal**, when the verdict is not Passed, ends with: *To fix what failed: say `mde verify` to the agent. It runs this, fixes each failure once, verifies again, and records what still fails as a Finding.* The tool reports; the agent fixes (Method 0.3.126).

2026-10-16 — 0.3.195 — The Workbench shows the complete design.

- **A capability design in the complete form** (Method 0.3.122) is shown as its tables ([design-document.ts](src/workbench/src/services/design-document.ts)): each entity with what it realizes (linked), its table and label; its attributes (column, type, nullable, key, check), extra columns, relationships (column, references, on delete, indexed), states and transitions, and Features; its operations (what each takes and gives, locks, calls, writes, the rules it enforces with where and the refusal, its failures, and why); then the use cases (actors, operations, pages) and the pages (route, kind, roles, fields, actions, links). Before, the Workbench showed only the Features each entity and operation applies, so a complete design looked nearly empty. An older design is shown as before.

2026-10-16 — 0.3.194 — No rule left in the tools: every Evidence row from the Features' checks (Method 0.3.125, branch `design-json`).

- **Deleted**: `requirements-check.mjs`, `architecture-check.mjs`, `okf-check.mjs`, `source-checks.mjs`, `reuse-check.mjs`, `ui-check.mjs`, `check-report.mjs`, and from `verify.mjs` the diagram, page set, documentation, migrations, seed, storage-tested, coverage, screenshots, server source, and architecture audit rows' logic. Their reports go when `verify` runs; the coverage reports (`coverage/api.md`, `pages.md`) and the test report stay, as presentation.
- **`mde verify`** runs the Features' checks after its scripts, with this run's `mde:build` and `mde:test` as facts, and every Evidence row they measure takes its result from them (`rowResults`): failed, skipped, partial, missing, present, or passed, with its detail, count, and report. A row none of whose checks applies is not shown. It runs `mde:lint` when the application declares it. `feature-checks` is shown, not counted. An application whose Method copy has no routed Check yet is checked by the Method the tools ship, until it updates.
- **The engine** proves each route: `check` by its steps; `lint` from `evidence/tests/lint.sarif` (rules tagged `mde:<check>`; findings with their place; suppressions said); `test` from scenarios tagged `@feature:<feature>/<check>`; `ask` from `evidence/checks/answers.json`. Rows sharing a title are told apart by the check's Target.
- **The facts** add every Specs document (front matter, text, links resolved), the folders, the Meta-model's concept types, the Method's stacks and Targets, the diagrams required and rendered, the guides, the logs, scripts, build parts, test counts, migration and seed reports, storage read back, screenshots, coverage (`apiCoverage`, `pagesCoverage`, measured without writing a report), test tags (`scenarioTags`, now in scenarios.mjs), the business rules, the dependencies and the stack, `.env` and `.env.example` keys, the server log, the lint report, the recorded answers, and the architecture audit.
- **`mde check`** prints every Check by route and result, and the count by route.
- **Still in the tools, as presentation or measurement**: the per-Target audit items (one per audit report), the suite reports, the diagrams summary, and the coverage's runtime-caller scan of the frontend (whether a page reads the real API).
- Tested: `specs-checks.test.js`, `run-checks.test.js` (with the lint route against a SARIF report), `scenarios-checks.test.js`, `checks-support.js`; the old modules' tests deleted or ported. On HR-prototype and planted faults, the old rows and the checks agreed: 120 of 120 for the Specs rows, 88 of 88 for the run rows. The tools' suite: 471 of 472 pass on their own; the failures under load are AI Assist and file-watch timing tests that pass alone.

2026-10-16 — 0.3.193 — The Design, Features, Use cases, and Schema checks are gone from the tools: the Features' checks measure those rows (Method 0.3.124, branch `design-json`).

- **`mde verify` fills each Evidence row the Features' checks measure from them**: a Check that says "(`mde verify`, <Title> row)" counts toward the row with that title. The row fails when one of its checks fails or cannot run, is partial when one is short, and passes otherwise, saying which checks were not applicable (no database, no backend yet). Design, Features, Use cases, and Schema are measured this way; any row can be.
- **Deleted:** `schema-check.mjs` (and the Markdown Storage View it read), `checkDesign` and `analyzeDesign` (design-model.mjs), `analyzeFeatures` and `checkFeatures` with the invocation-convention scan of source files (features-check.mjs), `checkUseCases` (authorization.mjs), and their reports (`evidence/checks/design.md`, `features.md`, `schema.md`, `use-cases.md`, removed when verify runs). What stays is what the facts are read with: the design readers and `storageFor`, `featureApplications`, `deriveAuthorization` and `mde authorization`.
- **The facts** add the design catalog (normalized, with its retired forms), each design's applied Features and design words, where each optional Feature is applied with its definition, the last test report's scenarios (tags, results, the operations they perform), whether there is a backend, and each requirement file's headings and attribute-table columns.
- **The engine:** a step's failure marked `short` makes a check partial; without its own Method copy (or one without a catalogue), an application's checks come from the Method these tools ship.
- Tested: the design, Features, and use-case tests run the rules through the engine on the same fixtures (`design-model.test.js`, `features.test.js`, `authorization-cli.test.js`); `feature-checks.test.js` is new (steps, the database check against a given catalog, the sandbox, partial results, the schema validator); `schema-check.test.js` is deleted with its module. On HR-prototype and five planted faults, the old modules and the checks gave the same result on all four rows.

2026-10-16 — 0.3.192 — `mde check`: the Features' checks, run from their steps (Method 0.3.123, branch `design-json`).

- **`mde check [project]`** runs every Check of the application's own Method catalogue: a `check` by its steps, matched against the Method's step vocabulary (`method/verification/steps.mjs`), or its `check js` block in a sandbox (`node:vm`, the facts only, a time limit); `test`, `lint`, and `ask` Checks are counted as proved that way; one with no route is counted as unproved. A `Given` step that does not hold makes a check not applicable; a line no step means is an error, never a pass. It prints each result with its failures and writes `evidence/checks/feature-checks.md` ([feature-checks.mjs](src/cli/feature-checks.mjs)).
- **The facts** ([check-facts.mjs](src/cli/check-facts.mjs)): the requirements (entities with attributes, to-one relationships, operations, Display label, states; use cases with actors and invoked operations; roles), the capability designs as written with their JSON Schema, the page set's anchors, the Authorization and the one the use cases derive, and the database's catalog (tables, columns, types, nullability, primary and foreign keys) when one is configured and reachable. A small JSON Schema validator for the Method's schemas. No fact reads source code.
- **`mde verify`** runs the same checks beside the existing ones and reports them as the `feature-checks` row of application-design.
- Known gap: a database that is configured but cannot be reached makes a `Given the application has a database` check not applicable rather than failed.

2026-10-16 — 0.3.191 — The Design and Schema checks read the complete design (Method 0.3.122, branch `design-json`).

- **An operation's realization is not a Feature.** In a capability design, an operation's `inputs`, `outputs`, `writes`, `calls`, `enforces`, `failures`, and `why` say how it is carried out; the Design check no longer reads them as Features or design vocabulary. What the operation applies is the rest of its map and its own `features` (`operationApplied`, [design-model.mjs](src/cli/design-model.mjs)); its realization is kept apart as `operationDesigns`. The Workbench's design view reads operations the same way.
- **Storage from the design.** `storageFor` takes each column from the complete design (an attribute's `column`, a relationship's `column` by the entity it `references`, the entity's `extra` with its `feature`), and from an older design's `storage.columns` and `storage.extra` as before, else the naming convention. The Schema check and the coverage report follow.

2026-10-15 — 0.3.190 — Evidence goes out of date only when what it describes changes.

- **The Evidence dashboard's "may be out of date"** counts only changes to the Specs, App, and Method areas (as `mde.json` names them) and the project's own `mde.json` and `package.json` ([FileService.ts](src/workbench/src/services/FileService.ts), `evidenceInputs`), for both uncommitted files and commits since the run. Before, any file outside the Evidence and Work areas counted, so a generated walkthrough or a note beside the project marked the Evidence stale. An App at the project root (`"app": "."`) keeps the old rule.

2026-10-15 — 0.3.189 — A walkthrough of part of the Workbench tree, as one HTML page.

- **`npm run walkthrough -- --folder <project> --node "<Area/sub/folder>"`** ([scripts/workbench-walkthrough.mjs](scripts/workbench-walkthrough.mjs)) opens a running Workbench (`--url`, default `http://127.0.0.1:3091`) on the project, expands the tree node, and opens the node and every file and folder under it in tree order (a folder when it has a view or README), screenshotting each. It writes one self-contained HTML file (`--out`, `.html` added when the name has none) with the screenshots, each page's title and path, a step list, Previous and Next, the arrow keys, and `#n` links to a step; it needs no server to host. `--depth` limits how far down it goes, `--skip ".dot,.svg"` leaves file types out, `--title` names the page. An unknown node is refused, with the nodes the tree is showing. In Windows PowerShell, quote the separator (`npm run walkthrough '--' --folder …`): PowerShell drops a bare `--`, npm then takes the flags as its own settings, and the script says so. It finds each tree item again by its path before clicking it, reopening its folders, because the Workbench redraws the tree when files change; an item that still will not open is tried once more, then left out with a note (`skipped …`, and a list at the end) instead of ending the run.
- **Trimming a walkthrough after it is made:** open the page with `?edit` (`walkthrough.html?edit`) to remove steps (✕ beside a step, or Delete for the one shown), undo, and save an edited copy (`<name>-edited.html`), which leaves the removed screenshots out. Without `?edit` the page shows no edit controls, so the hosted copy stays clean.

2026-10-15 — 0.3.188 — A test fixed.

- The runtime-reload test (0.3.179) wrote its new entity into an ABE folder, which the shared test app's `workbench.json` does not read (it names `specs/requirements/entities/`); it now adds the entity there.

2026-10-15 — 0.3.187 — Enhanced use cases (Method 0.3.120, preview).

- **Use case parsing** reads the enhanced form as well as the old: each Flow step with the operations indented under it (an indented line continues the step), `**Waits**` steps, named outcomes, alternatives anchored to a step (`At 3` / `At any step`, and where they end), and `Preceded by`. `operations` is the steps' and the written list's together, so `mde authorization` and the checks read either form. New fields: `flowSteps`, `outcomes`, `branches`, `precededBy`.
- **The use case wizard** follows an enhanced use case's steps exactly (no verb guessing): each step shows its change, else what it reads, and notes the other operations it runs, that it waits, and the alternatives that branch from it; the last step lists the named outcomes and the alternatives at any step. An old-form use case is walked as before.
- `compile-targets.mjs` honors a Feature's `status` (`preview`: compiled and marked; `off`: left out).

2026-10-15 — 0.3.186 — Entities' Display label (Method 0.3.119).

- **The runtime reads `**Display label:** …`** from an entity spec (one attribute, or several: `firstName lastName`, `givenName + familyName`, a note after a dash ignored) and labels records by it, in lists, references, and the prototype; a declared label wins over the guess, which stays for specs without one, or whose label names no attribute it has.
- **`mde verify`, Entity model row:** an entity with no Display label, one naming none of its attributes, or only the technical id, is reported.

2026-10-15 — 0.3.185 — Diagrams zoom and pan with the mouse.

- **Every diagram the Workbench shows** (Mermaid, and the inline SVG of DOT and workflow diagrams), in the Workbench and the Entity Data window: the wheel zooms in and out around the pointer once the diagram is clicked (so scrolling a page past a diagram still scrolls it), Ctrl/⌘ + wheel or a pinch zooms at once; a drag pans; a double-click returns to the whole diagram. Zooming changes the diagram's view, not its size, so it stays sharp and the page does not move; a drag never opens a link it started on. A hint shows on hover (`components/diagram-zoom.js`).

2026-10-14 — 0.3.184 — Follows Method 0.3.118: a prototype keeps the UI design Target.

- The stack catalog test expects `mde-runtime`'s Targets as business-requirements, ui-design, and prototype. The tools read a Strategy's Targets from its front matter, so nothing else changes.

2026-10-14 — 0.3.183 — The use case wizard follows the use case's Flow.

- **Its steps are the Flow's lines**, not the Invoked Entity Operations one after another (which showed Project, Employee, ProjectAssignment lists, then a form, with no link to what the actor does). Each line shows the page of the entity it names, by its verb: *selects, reads, identifies*: the records, to open the one meant; *creates, registers*: the Create form; *updates, corrects*: the chosen record's form; an invoked operation (approve, close…) or *deletes*: run on a chosen record. *Supplies, enters, provides* (the actor's input) opens the form a later line creates or updates, and that line then shows the saved record; *sees, confirms*, or a line naming nothing, stays on the record before it. Entities are recognized as the Method writes them, capitalized (lowercase only when nothing capitalized is named, so "the employee commitment" is prose). Invoked operations on an entity no line reaches follow the Flow.
- **Records carry through the walk:** a record opened, created, or changed is remembered (*Chosen so far* in the right panel) and fills the matching reference of a later Create form, when only one reference names its entity. The entity form takes initial values from `set.<attribute>=…` in its URL.
- **Use case parsing:** Preconditions, Input, and Alternatives written as a paragraph, not a list, are read as one item, not dropped.

2026-10-14 — 0.3.182 — A use case is walked as a wizard, one step at a time.

- **Entity Data window, a use case** (from a role in the left panel): a wizard instead of one long page. It opens on the use case (goal, actors, preconditions, flow); each Invoked Entity Operation is then a step of its own, the entity's page in a frame beneath it (Create its form, Read its records, Update the chosen record's form; a transition or Delete runs on a chosen record, the frame showing the result); it ends on the outcome and alternatives. Back and Next move between steps; *Walk it again* starts over.
- **The right panel lists the steps** while a use case is walked, the current one marked, those seen ticked, each a way back to it; it returns to the System details when an entity or a data model is opened.
- The window shows only its middle with `&embed=1`, as the wizard's frame does.

2026-10-14 — 0.3.181 — Each ABE is listed once, as its Primary Entity.

- **Entity Data window:** an ABE was a heading with its Primary Entity's name and then the same entity again beneath it. Now the Primary Entity is the ABE's row (bold), with a ◇ at its end opening the ABE's logical data model, and the ABE's other entities indented beneath it.

2026-10-14 — 0.3.180 — The prototype's left panel: ABEs and roles, no capabilities.

- **Entity Data window** (the ⚡ Live prototype, `entity-data.html`): the left panel lists the conceptual data model, then the **ABEs** whatever capability holds them, each under its Primary Entity's name (opening its logical data model) with its entities beneath, the Primary Entity first and in bold; entities no ABE holds are under **Other** (**Entities** when the application has no ABEs). Capabilities are no longer headings.
- **Roles**, below: each role with the use cases it performs (a use case's Actors naming the role), each opening its walkthrough against the live data; use cases no role performs are listed under *No role yet*. Before, use cases were listed per capability.

2026-10-14 — 0.3.179 — The runtime picks up Specs changed after it loaded.

- **The runtime's model was fixed at its first load**, and the folders it read at the project's first visit: an entity, ABE, use case, or authorization added while an agent built the prototype stayed unknown until the Workbench restarted, and `specs/design/authorization.json` naming the new entity failed every runtime request ("\"Client\" is not an entity"). A change under the Specs now reloads the model on the runtime's next request (the records stay: the data file is written after each change). With file watching off (a read-only Workbench), the model is read once, as before.

2026-10-14 — 0.3.178 — The new-project wizard creates what it shows; a prototype defaults to the `mde-runtime` stack.

- **The wizard sent no Strategy or architecture unless a card was clicked**, though it showed the first as selected: a project created as it stood had no Strategy (Current Work said "No Strategy selected yet"), `SERVER_SOURCE=api` in `.env`, and an Evidence README, even with Prototype shown. What a step shows as selected is now what is created, on the Review step too.
- **The stack step defaults to `mde-runtime`** (Method 0.3.117) when the Strategy is Prototype; a stack the person picks is kept, as the build's.

2026-10-14 — 0.3.177 — The Requirements view shows the conceptual data model and the use-case model.

- **Requirements view** (`views/requirements.md`): opens with the project's Conceptual Data Model and Use-Case Model diagrams, each drawn as in its own file with a link to open it, then the Capabilities, Entities, Roles, and Use Cases lists. A diagram not drawn yet says so. The Capabilities/Entities table, whose Entities list fell outside it, is now plain sections.
- **`{{diagram:<type>}}`**, a new view-page block: the Mermaid diagram of the project's file declaring that type (`conceptual-data-model-diagram`, `use-case-diagram`, …), found by type wherever it is.

2026-10-14 — 0.3.176 — Where the entities are is the runtime's to know; the Workbench stops warning about them.

- **The runtime's model loader finds an application's entities and use cases itself** (`runtime/meta-model.ts`: `specFolders`, `loadEntitiesFrom`, `loadUseCasesFrom`): the ABE folders and the legacy `requirements/entities/`, `requirements/use-cases/` and each capability's `use-cases/`, loaded as one model. Before, the Workbench worked out the folders and merged them, though the runtime's architecture says the loader does.
- **The Workbench no longer warns "Entities folder not found (specs\requirements\entities)"** on a project with no entities yet, which is every new one until the prototype's data step, and which named only the legacy folder. It passes on only folders `workbench.json` configures in place of the runtime's (`Application.specs.entities`, `useCases`).

2026-10-14 — 0.3.175 — A read-only Workbench lists every folder under its access root.

- **The read-only picker** now lists every folder directly under `accessRoot`, with or without an `mde.json` or `.git`, browsed as-is. A folder that holds projects lists those projects instead (`samples/` lists `samples/hr`, …); empty and hidden folders are left out. Folders named in `folders` are listed whenever they hold anything. The picker reads the folders on each visit, so a folder cloned onto the server shows without a restart.

2026-10-14 — 0.3.174 — A read-only Workbench lists repositories without an mde.json, such as industry-patterns.

- **The read-only picker** (an access root or `folders`) listed only folders holding an `mde.json`, so a repository like `industry-patterns`, which has none, could not be chosen, though the full Workbench browses such a folder as-is. A git repository's root without an `mde.json` is now listed too, and opens as-is. A repository that holds projects lists those instead, and a plain folder (no `mde.json`, no `.git`) still is not a project.

2026-10-14 — 0.3.173 — The Ubuntu server updates itself from GitHub.

- **`scripts/server-update.sh`:** run from cron (`*/5 * * * * bash <repo>/tools/scripts/server-update.sh`), it fetches `origin/main` and, only when there are new commits, pulls, builds (`npm ci` when `package-lock.json` changed, else `npm run build`), and restarts the PM2 read-only Workbench (or starts it the first time). A failed pull or build leaves the running Workbench as it is. One run at a time; it loads nvm's Node under cron; it logs to `logs/server-update.log`. `--force` rebuilds and restarts with nothing new; `MDE_BRANCH` and `MDE_PM2_APP` override the branch and app.

2026-10-14 — 0.3.172 — The Details panel can be opened at every width.

- **The right panel's expand button (⟨⟨) was hidden under the document tabs**, added since the phone layout: on a phone or a narrow window, where the panel starts closed, and on a desktop with it collapsed, the Details could not be opened. The button is drawn above the tabs, and the tabs leave it its room.
- **On a phone the opened panel had no width**: a rule from the first release hides the right panel below 1100px, and the phone overlay never set its display. It now shows as the overlay.
- **Between 900 and 1100px the Details had no way in at all** (hidden, and no ⟨⟨). There the right panel is now an overlay too: closed at first, opened by ⟨⟨, closed by a tap outside it; the navigation stays a column down to 900px.

2026-10-14 — 0.3.171 — Graph: the concept types' icons, and types grouped by area.

- **Nodes show their type's icon** (the concept type's, as in the Types view), ringed in the type's colour; a type without an icon stays a coloured circle. The type chips show the icon too.
- **The type chips are grouped by area**, as the tree is (Specs, Work, Evidence, App, Method, MDE Docs): a type sits where most of its files are. An area's name toggles all its types at once.

2026-10-14 — 0.3.170 — Graph: several types at once, and zoom to what is selected.

- **Types:** the legend is the filter. Each type is a chip that toggles: show any combination of types; none chosen shows every type. The single-choice dropdown is gone.
- **Zoom:** clicking a node zooms to it and the nodes it links to and from; filtering by types or search zooms to what matches (searching once typing pauses); Reset zooms back out to the whole graph.

2026-10-14 — 0.3.169 — The Details panel stops blinking; the Evidence header lays out.

- **Details panel:** refreshing the open file (a rebuild notification, which arrives for any change in the project, so constantly while an agent works) no longer dims the panel and pushes a "Loading the details of…" line above it before finding nothing changed. The line shows only when switching to another file, and overlays the top of the panel instead of moving its content.
- **Evidence page header:** the top bar's styles were on every `header` element, so the Evidence verdict (and the Types and Annotations views' headers) became a 64px flex row drawn above the page: verdict, summary, scope, and tallies squeezed into overlapping columns. They are now the top bar's alone (`body > header`). The verdict's summary is one labeled line each (Failed, Short of what is wanted, Checks failed, Checks not run), not one paragraph.
- **Evidence rules** show the Method's inline Markdown as text (a link's words, code as code) on the cards and in the Evidence Package's tables, not `[OKF profile](../../metamodel/okf.md)`.

2026-10-14 — 0.3.168 — The Evidence says which line is the rule and which the result.

- **Evidence dashboard cards** label their two lines: **Rule** (what the row proves, the Method's words) first, then **Result** (passed) or **Found** (anything else), this run's words. Before, "9 problems: data access outside the data layer…" sat beside "Each capability has its own source folder…" with nothing saying which was which.
- The Evidence Package's tables name the column **Rule**, not *What it proves*.

2026-10-14 — 0.3.167 — A faster loop (Method 0.3.114).

- **`mde verify --current` / `--target`** skip the build when the application's sources are unchanged since the last passing build (`evidence/tests/loop.json`); a full `mde verify` always builds.
- In the loop, **only the Targets' own suites run** when the application declares `mde:test:<suite>` (API, persistence, run-app: `api`; server: `unit` and `api`; web UI and prototype: `ui`); otherwise the full `mde:test`, and the run says which script to declare.
- **A failure the last loop run also had is marked** *same as the last run*, and the run says to record it as a Finding. The closing line now says to fix everything reported before running again.
- **`mde changes [--since <version>]`** prints the Method CHANGELOG entries after a version (default: the one `work/current/status.md` records as reconciled). **`mde update-app`** prints the entries between the versions it updated, so the agent never reads the whole file (33k tokens in professional, over its read limit).

2026-10-13 — 0.3.165 — `work/targets.json`: a record per Target and scope (Method 0.3.112).

- **The tools read the new shape** (`{ "<target>": { "<scope>": { started, completed, verified, audited, waived, delayed, leftOut } } }`): a Target is later until a record is started, in progress while one is started and not completed, due when every started record is completed; stale per record. The stage shown is the latest stage among the Targets in progress; the slice is the capabilities and use cases the records name. `mde verify` stamps `verified` on completed records only; `mde verify --current` checks the Targets started and not completed.
- **Coverage** takes `delayed` records (by requirement, capability, or `pages`) as deferrals, before the slice's own bounds, so an explicit delay shows its reason.
- **`mde update-app`** converts the file's first shape (`targets`, `slices`, `completedAt`…) and the older goal front matter, `scope.json`, and stage into records; the Goal's `scope` stays in, or goes back to, `work/goal.md`. Reached Targets are started, never completed.
- New applications get an empty `work/targets.json` (`{}`), and the Method acceptance run allows it in `work/`.
- The Evidence page and the Evidence Package name the dates `completed`, `verified`, `audited`; a later Target reads *not started*.

2026-10-13 — 0.3.164 — `mde verify --current` (Method 0.3.111).

- **`mde verify --current`** verifies the Targets in progress in the current slice, read from `work/targets.json` (their stage reached, not yet completed), each with its rows, Checks, and verdict, and an overall one; it writes no Evidence, and skips the build and the tests when every Target checked has Specs as its output. Nothing in progress: it says so, and passes. An application without `work/targets.json` takes its current stage's Targets. `--target <id>` stays, for one. Tested in `verify-current.test.js`.
- New applications' `AGENTS.md` and `CLAUDE.md` name `mde verify --current` as the loop.

2026-10-13 — 0.3.163 — Evidence `mde verify` did not write is refused, not trusted (Method 0.3.110).

- **The Evidence dashboard** shows none of the results of a package with no fingerprint from `mde verify`, or one changed after the run wrote it: the board stays pending and the page says why ("not written by `mde verify`"; it names the package's own `producedBy` when it claims another author). Reports' Evidence bars skip it too. Before, such a package filled the board as if verified, with only an "out of date" note.
- **No crash on a malformed package:** a `package.json` whose groups lack `items`, or whose findings lack `open`, is not taken as one. Professional's hand-written package (no `findings.open`) crashed the Evidence page (`pkg.findings.open is not iterable`).

2026-10-13 — 0.3.162 — `mde update` (Method 0.3.109).

- **`mde update`** is the agent's command for a Method update; the CLI accepts it too, as `mde update-app`. Run by hand, the tool no longer prints a prompt to copy: it says to tell the agent `mde update`, which merges, reads what changed, and brings the application in line.
- New applications' `AGENTS.md` and `CLAUDE.md` list `mde update` with the other commands; the quick start, operating concepts, and installation guide name it.

2026-10-13 — 0.3.161 — New applications' agent instructions say to verify in the loop (Method 0.3.107–0.3.108).

- **`AGENTS.md` and `CLAUDE.md`** written by `mde init`: besides the commands the user types, *verify your own work as you go*: after producing or changing a Target's output, run `mde verify --target <id>` yourself, fix, and run it again; never ask the user to run it. (An existing application gets the same rule from its Method's bootstrap, after `mde update-app`.)
- Ships Method 0.3.107 (industry patterns as the catalog now is: common models by subject) and 0.3.108 (the agent verifies its own work in every Strategy).

2026-10-12 — 0.3.160 — The documentation, brought up to date (Method 0.3.106).

- **Operating concepts** (`docs/operating-concepts.md`) is back: it had been deleted while the README still called it the authoritative explanation, and five pages linked to it. Rewritten for today: the areas of a project, Targets and Features, `work/targets.json` with its slices and dates, the stages with generate → verify → fix inside each, verification / audit / review / Evidence, and the commands.
- **Quick start:** the commands are text in any agent (`mde proceed`, `mde verify`, `mde audit`, `mde review`, `mde release`), no longer the slash commands; `work/targets.json` is named.
- **Workflow diagram:** the stages as the Method has them (Requirements to Release), the verify-and-fix loop inside each, verification of the whole and audit as the Strategy says.
- **The Workbench** and **Prototyping** pages say use cases are walked in the Entity Data window (one said they were not run there); "three ways" of feedback that listed five.
- **Archived:** engineering-for-reuse (built on retired ideas), architecture principles and the brownfield review guide (both from the MDEX era); the duplicate lessons page is removed. The Features report is generated (Method 0.3.106). Every link in the current docs resolves.

2026-10-12 — 0.3.159 — Document tabs in the Workbench.

- **Tabs** over the open document (`components/doc-tabs.js`): the pages you hold open, so you need not navigate back and forth. A plain navigation (a tree click, a link, a review's Prev/Next, Back) shows the page in the one *preview* tab (italic, with a 📌), replacing what it showed; the tab is kept by its 📌, a double-click on it, a double-click on the page in the tree, opening the page with Ctrl/Cmd+click or a middle click, or editing, annotating, or suggesting on it, and the next page opens a new preview. A page already open activates its tab. (A tab's double-click is counted by the tabs themselves: the bar may redraw between the two clicks, which the browser's dblclick misses. Without the 📌, nothing said the tab was a preview, and it read as tabs not working.) Tab names keep a readable width; the row scrolls when full. Each tab restores its scroll; × or a middle click closes one, its neighbour opening; ▾ lists them all (and closes the others). Remembered per project in this browser. On a phone, tabs show as icons, the active one named.
- **How:** `router.setCurrentPath` announces each navigation (`workbench:navigate`); the tabs follow it, so no view knows them. A tab reopens its page through the same path as the browser's Back.
- Tested in `test/browser/tabs.spec.js` (the preview replaced; 📌, a tab's and a tree double-click, Ctrl+click and middle click keeping one; an open page's tab; switching, closing, a reload), and driven on the real Workbench.
- **Tabs with the same name say where they are:** README open from three folders shows `README /`, `README markdown-dsl`, `README docs` (the fewest trailing folders that tell them apart), on the tab and in ▾. Each was always its own tab; all read "README".
- **The version badge** (bottom left) shows the tools' version; the project index's build counter is in its tooltip. Both wrote the same badge, and after a restart it read "v1".
- **The Details panel follows the page.** It was fetched only once the page had rendered, so for half a second or more it showed the previous file's details, unmarked. It is now fetched beside the page (`views/doc-viewer.js`), and while it loads the panel says whose details are coming and dims the previous file's (`components/file-details.js`).
- **Fixed on the way, found by the test suites:**
  - Markdown links and images (`[x](javascript:…)`) went into `href`/`src` unchecked: a script URL is now `#`, as in an HTML block (`markdown.js`), so a Spec cannot carry a script link (a workflow's steps table did).
  - The Evidence summary said "All checks pass" beside a failed row; it now leads with what the verdict rests on. A row whose condition the application does not meet (pages, without a user interface) is no longer shown from a run's results.
  - A legacy `scope.json`'s slice name is kept, and named as where the deferrals are.
  - A missing readiness log is named in its problem ("missing `env-check.log`").
  - `migrate-features` kept the blank line after `## Features`.
  - The router runs outside a browser (its own tests).
  - The Entity Data window's use cases have their own heading class, not an ABE's.
  - The Method CHANGELOG no longer links pages it removed.
  - Tests brought up to date with earlier changes: requirement counts, the area summary checks, the Specs and source group, MDE Docs in the tree, no implementation column in Features, the database facts, `mde release`. Driven by hand against a copy of the professional sample: no console errors; the tabs and the toolbar stay pinned as the page scrolls.

2026-10-12 — 0.3.158 — `mde verify --target`; OKF compliance; diagrams judged per Target; the verdict is the completed Targets' (Method 0.3.105).

- **`mde verify --target <id>`**, for the agent's loop: verifies one Target and prints its rows and Checks, passed or not, with what to do next; the Evidence Package is left as the last full run wrote it. A Target whose output is Specs (its stage before the skeleton) skips the build and the tests. A completed Target that passes gets its `verifiedAt`. An unknown Target is refused (exit 2).
- **OKF compliance** (`okf-check.mjs`, `evidence/checks/okf.md`): rows `okf-requirements`, `okf-architecture`, `okf-design`, each on its own folder of `specs/`: front matter naming a concept type of the Meta-model (the application's copy, else the tools'), reserved `index.md`/`log.md`, no sequential ids, relative links resolving (the requirements' links stay the Requirement links row's). On the samples: proServices conforms; professional uses `page-set` and `capability-design-overview`, which the Meta-model does not define; serviceProvider has 21 Specs with no front matter and a broken link.
- **Diagrams per Target:** `diagrams` (requirements), `architecture-diagrams`, `navigation-diagram`, `physical-data-model`, each counting its own diagrams and the rendered SVGs beside them (`diagramInventory` names each diagram's row). The overall check is `diagrams-all`, shown in the run, not counted.
- **The verdict, with dates, is the completed Targets' alone:** a raw check (the build, the tests, a spec check) counts only through the boxes it fills, so a Target in progress no longer fails the run through it; with nothing completed in the slice, the verdict is Pending. Without `work/targets.json`, every check counts, as before.
- Tested: `okf-check.test.js`; `spec-source-checks.test.js` (the new rows are the Method's); `diagrams-and-verify.test.js` (`diagrams-all`).

2026-10-11 — 0.3.157 — Verify and audit by the work's Targets and their dates (Method 0.3.104); use cases in the Entity Data window.

- **`work/targets.json`** (`work-targets.mjs`): read for the Goal's Targets, left out, scope, the current slice (its scope, stage, deferrals, and each Target's dates), and the waivers. An application without it is read from the old places (`work/goal.md`'s front matter, `work/current/README.md`'s stage, `work/current/scope.json`) and graded as before: every Target whose stage is reached.
- **The outline and the board** (`evidence-outline.mjs`): a Target is due (graded) only when completed in the current slice; reached but not completed, it is *in progress*: its boxes and Checks are measured and shown, never counted in the verdict (`counts.inProgress`). Each Target carries its dates and whether its verification or audit is stale.
- **`mde verify`** writes `verifiedAt` for each completed Target whose evidence all passes (its audit aside), and `evidence/README.md` says per Target: in progress, or completed, verified, audited, with *not verified since* / *not audited since*, and the slice graded. The Workbench's Evidence page says the same.
- **Coverage:** a requirement outside the current slice's scope (its capabilities, or its use cases) is deferred to a later slice, not missed; deferrals come from the slice.
- **`mde update-app`** migrates once: writes `work/targets.json` from the old places, removes `targets`, `leftOut`, `scope` from `work/goal.md`'s front matter and `stage` from `work/current/README.md`, and deletes `work/current/scope.json`. A new application gets `work/targets.json` with its Targets `pending` and a first slice at Requirements. Tested in `work-targets.test.js` (states, staleness, slice scope, stamping, and the legacy read).
- **Use cases in the Entity Data window:** each capability lists its use cases (`useCases` on `GET /capabilities`); one opens its walkthrough against the live data: goal, actors, preconditions, flow, and each invoked entity operation to run (Create opens the form, Read the records, a transition on a record it applies to), or, for an executable use case, its inputs and Run (`views/use-case-walkthrough.js`). The walkthrough had gone with the Workbench's Live view; the Method's Prototype still relied on it.

2026-10-11 — 0.3.156 — The audit summed on the Evidence page; Slices and layers no longer passes a placeholder (Method 0.3.101).

- **Audit summary**, under the verdict, in `evidence/README.md` and the Workbench's Evidence dashboard: genuine, fake, and not exercised across every report (the Architecture Audit with the others), a line per report, and the most severe fakes with their fix (`auditSummary`, `evidence-facts.mjs`; `audit` in `package.json`). Not audited yet, it says to say `mde audit`.
- **Slices and layers:** each capability's folder must hold a route, a service, and a repository, each with real code naming the capability's entities; a one-line placeholder fails. On proServices: 12 problems, a route, service, and repository missing in each of the four capabilities.
- Tested in `spec-source-checks.test.js` and `evidence-view.test.js`.

2026-10-11 — 0.3.155 — An Audit report row for every Target (Method 0.3.100).

- **Evidence board:** every kept Target has its *Audit report* row (the Method's `audit` row, per Target), pending until `mde audit` writes `evidence/audit/<target>.md`; the architecture's is the Architecture Audit, its own row. Before, only the Architecture audit showed, and a Target never audited was invisible. Tested in `evidence-view.test.js`.

2026-10-11 — 0.3.154 — Evidence rows come from the Targets; Storage tested apart from Schema (Method 0.3.99).

- **No hand-coded rows.** `evidenceRows` (`evidence-outline.mjs`) reads the rows each Target defines (the catalogue's `evidence`); the board's boxes, each row's Target (`targetOfItem`), and every item `mde verify` writes take their title and what they prove from there. Removed: `BOXES`, `ITEM_TARGET`, the titles in `verify.mjs` (and its suite-title table), and the definitions in the check modules, which now name only the row ids they measure (`REQUIREMENTS_ROWS`, `ARCHITECTURE_ROWS`, `SOURCE_ROWS`). A suite's and an audit's rows take the words of the `suite` and `audit` rows.
- **Schema** reports the Specs against the database only; **Storage tested** is its own row: which entities' writes a passing test reads back from the database, and which not yet (proServices: Client; not yet Contact, Engagement, Assignment, WorkItem, Professional).
- Tested: `spec-source-checks.test.js` checks every row the tools write is defined in the Method; `evidence-view.test.js` takes the rows from the Method.

2026-10-10 — 0.3.153 — Commands are text: no `.claude/commands/` (Method 0.3.98).

- **`mde init`** no longer writes `.claude/commands/*.md`; `AGENTS.md` (and `CLAUDE.md`) name the commands as text: `mde proceed`, `mde verify`, `mde audit`, `mde review`, `mde release`.
- **`mde update-app`** removes the command files earlier versions wrote (recognized by their description line; a command file of the user's own stays), and says so; `--dry-run` lists them.
- **Workbench:** the Work view's "Release Current" sends `mde release` to AI Assist, not `/release`.
- Tested in `app-scaffold.test.js` and `update-app.test.js`.

2026-10-10 — 0.3.152 — `mde verify` checks the Specs and the source, Target by Target (Method 0.3.97).

- **New checks**, each a row of the Evidence under its Target, with its section in a report under `evidence/checks/`:
  - `requirements-check.mjs` → `checks/requirements.md`: Entity placement, Entity model, Requirement links, Use case references, Operations used, Roles, Business rules, Capabilities, Domain.
  - `architecture-check.mjs` → `checks/architecture.md`: Architecture overview, Architecture decisions.
  - `source-checks.mjs` → `checks/server-code.md`, `checks/run-app.md`, `checks/dev-setup.md`: Slices and layers, Logging, Live slices, Stack conformance, No placeholders, Operation markers; Runtime scripts, Start and health (from the logs `mde:start` and `mde:health` leave; verify starts nothing), Base path; Configuration, Readiness logs, Imports declared.
- The run's summary prints one line per area; the verdict counts the rows on the board, by stage, never a later stage's.
- **Evidence board:** a Check whose rows were all skipped (traceability off) is *not applicable*, never passed.
- On proServices: Requirements and Architecture agree; Server finds no source folder per capability and SQL outside a repository (`main.ts`, `shared/session.mjs`); Development setup finds `NODE_ENV` missing from `.env.example`, `env-check.log` and `smoke.log` never written, and `express` imported but not declared.
- Tested in `spec-source-checks.test.js`.

2026-10-10 — 0.3.151 — `mde verify` says how to get the audit (Method 0.3.96).

- When no audit report exists, `mde verify` ends with "Not audited: … say `mde audit` to the agent", and the Evidence Package's Architecture audit row says the same in place of a bare "Not audited" or "0 of N decisions audited". `mde init` installs the new `audit` command beside the others (as a Claude Code command, `.claude/commands/audit.md`); `mde update-app` does not add it to an existing application, where saying `mde audit` to the agent works from the Method page alone.

2026-10-10 — 0.3.150 — A Check is not passed by a later stage's box; a Feature on every operation is warned (Method 0.3.95).

- **Claims measured by a later stage's box** count by that box's latest result (`fromBoxes`, `evidence-outline.mjs`). Before, a box marked *later* counted as passed: on proServices, `end-to-end-tests/page-operations-tested` showed ✅ Passed with 0 of 25 operations tested through pages.
- **Design check warns** on a Feature applied to every operation that changes something (reads left out): what every operation does the same way is the architecture's, not a Feature applied to each (`analyzeDesign`). The report's section is now *Warnings*. On proServices: `aggregate-transaction` and `operation-input`, each on all 19.
- Tested in `design-model.test.js`.

2026-10-10 — 0.3.149 — Committing the evidence no longer makes it "out of date".

- **Evidence staleness:** a commit after the run makes the Evidence page warn only when it changed a file outside the Evidence and Work areas (`changedSinceCommit`, `FileService.ts`), as the uncommitted-files check already did. Before, committing the evidence itself (`refresh verification evidence`) always showed "It was produced for commit …; the project is now at …". The warning now names the files changed. Tested in `evidence-staleness.test.js`.

2026-10-10 — 0.3.148 — No operation defaults (Method 0.3.93).

- **Design check:** a catalog `defaults.operation` is reported: what every operation does the same way is the architecture's, and an operation's own design is its Entity Design (`design-model.mjs`). Tested in `design-model.test.js`.

2026-10-10 — 0.3.147 — Business rules from the requirements, not from design guards (Method 0.3.92).

- **`readBusinessRules`** (`cli/business-rules.mjs`): every Business Rule with its id, from the entities' `## Rules` entries (`- **Name** — …`) and the rule files under `rules/` or `business-rules/`.
- **Scenarios check and Coverage** list one row per Business Rule, proven by scenarios tagged `@rule:<id>`, in place of one row per design `guard` sentence. On proServices: 3 rules, where there were 19 sentences.
- **Design check:** a `guard` left in a capability design is reported as retired, with where the rule, the authorization, and the inputs belong.
- Wording: the Scenarios item proves "every use case and business rule".
- Tested in `reuse-and-vocabulary.test.js`, `coverage-report.test.js`, `design-model.test.js`, `features.test.js`, `design-terms-view.test.js` (and `design-model.test.js`'s catalog view expectations brought up to the design-only page of 0.3.140).

2026-10-09 — 0.3.146 — No `implementedBy` from the design; scope words agree; foreign keys in the Storage View (Method 0.3.91).

- **Features check:** no longer asks the catalog for an `implementedBy`, nor that the file it names exists; its report drops the *Implemented by* column. That a Feature is implemented once is the Reuse row's. The Terms analysis and Coverage follow (a Feature is built when the implementation map says so). `mde migrate-features` no longer carries `implementedBy` into the catalog.
- **Scope words:** the Method's `application` and `relation` are the tools' `app` and `relationship` everywhere a Feature's scope is compared (`design-model.mjs`). An application Feature with `appliesTo: application` was refused as invalid.
- **Storage View:** each to-one relationship of an entity (cardinality 1 or 0..1) is stored as `<referenced entity>_id`, as `storage-naming` says, unless the design names the column (`storageFor`, `readEntity`). The Schema row reported every foreign key as "in the database but not in the Storage View".
- Tested in `design-scope-and-keys.test.js`, `features.test.js`, `reuse-and-vocabulary.test.js`.

2026-10-09 — 0.3.145 — The default project obeys the configured access; `bin/mde.mjs` is executable in git.

- **No default outside the access.** Started with no project, `mde workbench` takes the folder it runs in as the default project when it holds an `mde.json`. That default now passes the configuration's `accessRoot`/`folders` like any other project: one outside them is not served, and the bare URL shows the picker (`main.ts`). Before, a server started from `tools/` with a read-only configuration browsed the tools folder itself, and opened files such as `dist/workbench/views/…` that are not a project's.
- **`bin/mde.mjs` is recorded executable** (mode 100755), as the build makes it, so a build on Linux no longer leaves it modified.

2026-10-09 — 0.3.144 — The Workbench's stylesheets and scripts load without a project cookie.

- **Shared assets need no project.** `/style.css`, `/themes/*.css`, the client scripts and images (`public/workbench/`) are served before a project is resolved (`serveSharedAsset`, `services/Files.ts`, called from `main.ts`). Before, they were served only once a project resolved, from `?folder=` or the project cookie: a Workbench started with no project (as on a server, `mde workbench --config …`) behind a proxy that drops or rewrites `Set-Cookie` answered them with the picker's "Not found", and the page showed unstyled. Pages (`.html`) still go through the project. Tested in `shared-assets.test.js`.

2026-10-09 — 0.3.143 — Read-only Workbench: the project selector lists the folders under the root, nothing else.

- **Project selector, read-only.** With the site preset and an `accessRoot` (or `folders`), the header's project selector and the `/picker` page list every project folder under the root (a folder holding an `mde.json`, a few levels down; a project's own folders are not searched), named by its path from the root, in place of this machine's registry. *Open folder…* and *New folder…* (and the picker's *Open by path* and *New project*) are not offered; the server already refused them. `GET /picker/projects` says so with `canOpen` and `canCreate`. Documented in [the Workbench guide](../docs/workbench.md#configuring-the-workbench). Tested in `picker-readonly.test.js`.

2026-10-09 — 0.3.142 — Start Wizard: the application name, and input files (Method 0.3.90).

- **Application name** on step 1 starts filled with the folder's name and is edited in place; before, it was an empty field with the name only as a placeholder.
- **Input files** on step 1: pick any number (up to 20 MB in all), see each with its size, remove one. `createApp` (`cli/app-scaffold.mjs`) copies them, as given, into `specs/requirements/inputs/` (a name reduced to its file name, a repeated name numbered), and `specs/requirements/domain.md` lists them under *Inputs* for the agent to read first. Review & Go shows them; `/wizard/create` takes them base64-encoded, with a 32 MB request limit. Tested in `app-scaffold.test.js`.

2026-10-09 — 0.3.141 — No Test Vocabulary: scenarios are read by their tags (Method 0.3.89).

- **Tags, not step phrases.** `scenarioActs` (`cli/scenarios.mjs`) reads what a scenario claims from its tags alone: each `@<entity>.<operation>` it performs, refused with `@refusal`, through the pages with `@e2e`, and each `@page:<page>` it uses. Coverage (`coverage-report.mjs`), the Features check (`features-check.mjs`) and the Schema row use it; no `specs/design/test-vocabulary.json` is read.
- **Schema row:** an entity's storage is checked by a passing scenario tagged `@storage` with the entity's operation tag (`storageChecked`, `evidence-facts.mjs`).
- **Scenarios check:** no longer requires every step to be a vocabulary phrase; `vocabularyParser`, `vocabularyMatcher` and `unknownSteps` are removed from `ui-check.mjs`.
- **Workbench:** a feature file's steps are shown as written, with no phrase flags; a `@feature:<id>/<promise>` tag links to the Feature in the design catalog; the Test Vocabulary page is gone.
- Tests updated: `coverage-report.test.js`, `features.test.js`, `feature-view.test.js`, `reuse-and-vocabulary.test.js`.

2026-10-09 — 0.3.140 — The design pages show design only (Method 0.3.88).

- **Design catalog page:** only the optional Features the application selected, each with what it gives, the application's realization, parameters and added columns, and where it is applied. Gone: the implemented-and-verified summary, the verification badges, the problem lists, *Means*, *Implemented by* and *Verified by*; how a Feature is built and proven is the Evidence's. The design vocabulary (`guard`, `sets`…) is not listed as a Feature.
- **Capability design page:** a chip shows what the Feature gives, with no state; the column reads *Features*.
- `FileService` no longer runs the Terms check to draw these pages. Tested in `design-terms-view.test.js`.

2026-10-09 — 0.3.139 — All Targets per architecture (Method 0.3.87).

- **`evidenceOutline` includes every architecture Target.** One is not kept only when the Strategy or Goal does not keep it (*not part of this strategy*); its `needs` are never checked. Needs apply only to the fallback outline, with no architecture.

2026-10-09 — 0.3.138 — The architecture's Targets declare their needs (Method 0.3.86).

- **Persistence is not dropped before the database is built.** `evidenceOutline` takes each `needs` of a Target the architecture lists as met (`persistence` → `database`, `web-ui` → `ui`, …), besides what the App area shows. Before, a project with no `app/migrations/` yet lost persistence and persistence-design as *needs database*, and Migrations and Seed data with them. Tested in `evidence-view.test.js`.

2026-10-09 — 0.3.137 — Every architectural Target in the Evidence (Method 0.3.85).

- **The Evidence outline holds every Target of the architecture.** `evidenceOutline` (`src/cli/evidence-outline.mjs`) adds each architecture Target the Goal's record or the Strategy does not keep, as not kept, with why: *not part of this strategy*, or *left out by the Goal, not part of this strategy*. `mde verify`'s page and the Workbench's Evidence dashboard name them on the *Not kept for this Goal* line. Before, a Goal's `leftOut` Target was missing from both. Tested in `evidence-view.test.js`.

2026-10-08 — 0.3.136 — Default Workbench configurations, full and read-only; the port in the configuration file; Git history from the project's repository only.

- **Git history is the project's.** The details panel's Git history comes only from the project's own repository. A file that belongs to another one (MDE's own docs and Method, served beside the project) shows none, instead of MDE's commits; the history API answers it with `outside: true`. Tested in `external-and-blank-app.test.js`.

- **The Workbench's configuration file sets its `port` and `host`.** `mde workbench` reads them from the file named with `--config` (or `MDE_WORKBENCH_CONFIG`, or `workbench.config.json` in the project folder). `--port` and `--host` win over the file, and the file wins over `MDE_WORKBENCH_PORT` and `MDE_WORKBENCH_HOST` from the project's `.env`; without any, the port is 3091. This is documented in [the Workbench guide](../docs/workbench.md#configuring-the-workbench) and in `mde --help`.
- **`config/workbench.full.json`:** port 3091, every plugin on (changed files, edit, AI Assist live, logs), every project allowed.
- **`config/workbench.readonly.json`:** port 3092, so it runs beside the full one, and the site preset. It serves only the projects inside its `accessRoot`, `../../..` from the file, which is the workspace that holds `mde/`; change it to where your projects live. No edits or writes, no file watching, no log files, and AI Assist in demo mode (it calls no AI). Add `accessRoot` or `folders` to limit the projects it serves.
- **`config/pm2.readonly.config.cjs`:** keeps the read-only Workbench running under PM2 (`pm2 start config/pm2.readonly.config.cjs` from `tools/`), restarted on failure. It opens on the workspace unless `MDE_READONLY_PROJECT` names another folder, and runs the built Workbench, so build first.
- **Using them:** `mde workbench <project> --config <file>`, or `npm run start:full -- <project>` and `npm run start:readonly -- <project>`. The `config/` folder ships with the package.

2026-10-08 — 0.3.135 — Migrations and Seed data in the Evidence; the old Aspect and Design Term forms retired (Method 0.3.84).

- **`mde verify`: Migrations and Seed data** (with a database, under persistence):
  - `migrationRun` reads `evidence/tests/logs/migrate.log`: the last run's exit, and how many runs the log holds. It is partial when the log keeps earlier runs, and failed when the last run failed.
  - `seedCoverage` reads `evidence/built/seed.json` against the entities of the Specs in the Goal's scope: *19 of 19 entities seeded*. Without the report it is missing ("not reported by the application").
- **Retired, and reported instead of read:**
  - the catalog's `terms` form, an entity's `terms`, and former names: Design check;
  - `## Aspects` sections, Aspects columns, former names in `## Features`, and scenarios carrying `@term:` or `@check:`: Features check;
  - `aspect:` Storage View markers: Schema check;
  - `@check:` as a Check's proof: the outline;
  - `term:` deferrals: coverage.
  
  `provesOf` reads only `@feature:` tags. `mde migrate-features` still reads every old form, through the aliases.
- **Runtime and Workbench off `aspects.json`:**
  - `loadFeatureCatalog` reads `method/optional-features/catalog.json` (`loadAspectCatalog` and `aspectsFor` are removed);
  - the Workbench's catalog path is `specs.features` (default: the application's Method copy, else the tools');
  - the `audit` Feature is `audit-trail` in the runtime, the System tab, and the fixtures;
  - the design view's "adopts aspect" badge is gone.
- **The Workbench design view** keeps the design vocabulary, so a `guard` or `unique` chip shows its meaning on hover. The catalog page lists only the application's own entries.
- **Tests:**
  - new `seed-and-migrations.test.js`;
  - the retired forms reported (design and features);
  - `design-model`, coverage, reuse, schema and evidence-view fixtures moved to the unified form.

2026-10-08 — 0.3.134 — The Goal's Targets; front matter shown in full (Method 0.3.83).

- **The outline follows the Goal's Targets** (`evidence-outline.mjs`).
  - `readGoal` reads `targets` (a list, or `pending`) and `leftOut`. When the Goal records its Targets, they are the outline; otherwise they are derived from the Strategy and the architecture, as before.
  - The new `goalTargets` says whether the Goal records them, whether they are pending, and whether it is **out of step**: a Target it holds that the Strategy and architecture no longer give, or one they give that it neither keeps nor leaves out.
- **The Evidence page** says where the Targets come from, linking the Goal, and warns when the Goal is out of step. The README `mde verify` writes says the same on its "For:" line.
- **Front matter in the Workbench.** Everything but `type`, `title` and `id` is shown (`name` was hidden too). A nested or list value is folded into its key's value instead of lost: `scope:` with `capabilities: […]` beneath it, or a `targets:` or `tags:` list of `- item` lines.
- **Tests:**
  - the outline from the Goal's record;
  - out of step after an architecture change, and its dashboard warning;
  - a pending Goal;
  - front matter with `name`, a nested value and a list.

2026-10-08 — 0.3.133 — The unified Feature, implemented (Method 0.3.82).

- **`src/cli/feature-catalog.mjs` (new)** reads:
  - the Method's optional Feature catalog;
  - the design vocabulary;
  - an application's catalog, in either form (unified `features`, or older `terms` resolved by id, then by `adopts`, through the aliases).
  
  Every reader (Design, Schema, coverage, the Workbench's design views) sees canonical Feature ids. `provesOf` reads `@feature:<id>/<promise>`, `@feature:<id>`, and the older `@term:<name>`; that last one proves the Feature but no promise.
- **`mde verify`: the Features check (`src/cli/features-check.mjs`, new) replaces the Terms check.** The Evidence row is **Features**, counted as *promises proven*. For every application of an optional Feature (on an entity, an attribute, an operation, a use case, or the application; in the requirements, the design, or a default), it checks that:
  - the Feature is known and valid for that kind of object;
  - it is allowed where it is applied (`appliedIn`);
  - a requirement is realized by the design or a default;
  - it is implemented once (`implementedBy`);
  - each promise is proven **on that object**, by a passing scenario tagged with the promise that performs one of the object's operations (an operation tag, or a Test Vocabulary step naming it);
  - when the architecture declares an invocation convention (`invocation: { entities, marker }` in the overview's front matter), each entity's file marks a call for every Feature it applies, and for none it does not.
  
  It writes `evidence/checks/features.md` and removes the old `checks/terms.md`.
- **Claims:**
  - Checks are reported by their authored ids (`<feature>/<promise>`).
  - A scenario tagged `@feature:<feature>/<promise>`, or by the older positional `@check:<feature>.<n>` (looked up through the catalogue's `alias`), proves its Check.
  - Check measures may name the Features row.
- **The design model:**
  - A capability design's entity `features` (or older `terms`) and operation maps are read by canonical id.
  - `appliesTo` may list several kinds.
  - The design vocabulary needs no catalog entry.
  - The Design report names the former names a catalog still uses.
- **Coverage.** The "Design terms" group becomes **Features**, keyed `feature:<id>`. An older `term:<name>` deferral in `scope.json` reads as the Feature it resolves to. The design vocabulary has no row of its own: a guard is its rule's row.
- **The Schema check** reads the Storage View marker `feature: <id>`, and the older `aspect: <name>`.
- **`mde migrate-features [project] [--write]` (new, `src/cli/migrate-features.mjs`)** rewrites:
  - requirement `## Aspects` sections (and attribute columns) to `## Features`, with Feature ids;
  - catalog `terms` to `features`: a Method Feature keeps only the application's realization, `implementedBy`, `adds` and options; the vocabulary leaves; the application's own terms stay whole; `defaults.app` becomes `defaults.application`;
  - design maps;
  - `aspect:` markers;
  - `@term:` and `@check:` tags.
  
  It lists the `@feature:<id>` tags that still need their promise, for a person to fill in; it never guesses one. It reports unless `--write`.
- **The Workbench.** The catalog and capability design views read either form by Feature id, and say "Features applied".
- **Tests:**
  - build Features carry `kind` and authored Check ids;
  - the optional catalog compiles clean, is current, and leaks into no Target;
  - aliases, normalization, and proof per object;
  - the `appliedIn`, realization and invocation-convention problems;
  - `migrate-features`, dry run and written;
  - a Check found by its positional alias;
  - the existing coverage, design-view, Terms and `verify` tests are moved to the new names.

2026-10-08 — 0.3.132 — The unified Feature proposal, revision 7: build and optional Features.

- **[The proposal](../docs/MDE-Unified-Features-Proposal.md) is now revision 7.** It resolves the open review items of section 16.
- **Two kinds of Feature, replacing the single `level`:**
  - *Build Features* ("rules for the work", renamed) always apply, compiled into Targets.
  - *Optional Features* (the former Aspects and Design Terms) have their own catalog, `method/optional-features/`. They are never compiled into Targets and apply only where a Spec applies them.
  - Whether an optional Feature is a business need or a technical choice is recorded where it is applied; `appliedIn` limits where that may be.
- **Proof per application:** a promise is proven on each object that applies the Feature, through the operation tag beside the promise tag.
- **Stack-declared wiring:** a stack's Architecture may declare an invocation convention, which `mde verify` then checks. ServiceProvider's entity-class pattern becomes such a convention.
- **One id scheme:** build-Feature Checks get authored promise ids and `@feature:<id>/<promise>`, with `@check:` kept as an alias.
- **Section 9.3:** "Dependency" folds into "Before".
- **Section 16.3** is marked resolved by Method 0.3.81.

2026-10-08 — 0.3.131 — Each Check a claim; waivers; not applicable kept apart from passed (Method 0.3.81).

- **Claims.** The outline carries each kept Target's Checks from the catalogue. The board reports each one once, under the first kept Target that lists it:
  - passed or failed, as the `mde verify` rows it names (by id or title);
  - or by its scenarios tagged `@check:<id>` in the last test report (`checkScenarios`, from `scenarios.mjs`);
  - not applicable, when the application lacks a condition the Check needs;
  - waived, later, or not run.
- **Waivers** come from `work/current/scope.json` `waived` (`readWaivers`), by item or Check id. A waived box that did not pass shows as 🤝 Waived, with the reason. Waived boxes and Checks are neither passed nor short.
- **The verdict:** a failed Check fails the Evidence, and a Check not run keeps it Partial.
- **`mde verify`:**
  - the summary names failed Checks and counts those not run;
  - each Target section of the README adds a Checks table (Check, Status, Witness, Claim) with a tally;
  - `package.json` carries `claims`.
- **The Workbench's Evidence page:**
  - each Target shows its Checks, collapsed under a tally and opened when one failed;
  - each witness is linked: the row's report, or `file:line` of the scenario;
  - the header adds the Checks' tally.
- **Tests:** a board and dashboard test for claims and waivers, and the README's Checks table in the `verify` test.

2026-10-08 — 0.3.130 — The Evidence outline: Goal, Strategy, Targets, then results.

- **The outline exists before any run.**
  - The new `src/cli/evidence-outline.mjs` builds it.
  - The Goal sets the scope: the whole application, or named capabilities.
  - The Strategy picks the Targets: the architecture's (overview `targets`, else the stack's), or its own list.
  - Each Target is kept when the application meets its `needs` (ui, database, backend, integration, deployment), and is due or later by its `stage` against Current Work's.
  - With no Targets recorded, every Target is shown, kept by its needs, and the page says so.
- **The board fills the outline's boxes.** Each box gets the latest `package.json` item with its id, or shows as pending ⏳ (later 🕒 when its Target's stage is not reached).
  - The verdict covers only the boxes that are due.
  - The verdict is "Pending" when nothing is measured yet.
  - Under a Strategy with optional verification, the verdict is information, not a gate.
- **`mde verify` writes the README by Target** (one section per kept Target), with a "For:" line and "Not kept for this Goal: …". Its pass/fail comes from the board. `package.json` carries the `outline`, and each item its `target`.
- **Coverage honours the Goal's scope.** Capabilities outside it are deferred ("outside the Goal") and left out of the API and page counts.
- **The Workbench's Evidence page** builds the outline live on opening, even before the first `mde verify`, and places the latest results in it.
- **The Target catalogue** carries each Target's `title`, `stage` and `needs` (`method/scripts/compile-targets.mjs`).
- **Tests** cover the dashboard by Target (pending, later, not kept, before any run) and the README by Target.

2026-10-08 — 0.3.129 — The unified Feature proposal: how Features are invoked.

- **[The proposal](../docs/MDE-Unified-Features-Proposal.md) is now revision 3.** Section 9 becomes "Realizations and How They Are Invoked":
  - **The pattern, layer by layer:**
    - Controller: routes;
    - an entity class per entity, extending a base class (template method) whose event methods (`beforeTransition`, `afterTransition`, `onQuery`, `onSchema`, `afterCommit`…) call the Feature functions the entity applies, in its own order;
    - shared Feature functions;
    - a generic repository;
    - Unit of Work (`ctx`);
    - a transactional outbox and an after-commit dispatcher for reactions.
  - **The rule:** every write goes through an entity class. Repositories are called only on the entity-class path.
  - **Two kinds of Feature:** those that shape the operation (in-transaction) and those that react (after commit).
  - **A Mermaid sequence diagram** of submitting a service request: the stale-version refusal and rollback, the history and journal writes, the outbox event, and the notification after commit. Checked to render with the Workbench's Mermaid.
  - **Who writes what:** entity classes are generated from the Specs, then owned. The Method gives the contract, the AI writes the code.
  - **The `mde verify` checks** that keep code and Specs in step.
- **Elsewhere in the paper:** the summary, repository impact, migration plan, acceptance criteria and principles now include the pattern.
- **`appliedBy` is renamed `level`** (`requirement`, `design` or `work`): the Feature declares what it is.
  - Three rules: exactly one level per Feature; the level decides where it may be applied, and `verify` checks it; realizations aren't Features.
- **All Features compile into the regular Targets, once, as agreed.** A Feature for objects keeps its compiled text short (about 0.6–0.8 KB, roughly 20–25 KB for all 37) and its implementation in code. An earlier line saying the compiler ignores them is corrected.

2026-10-08 — 0.3.128 — The unified Feature proposal, revised, in the docs.

- **[Unifying Features, Aspects, and Design Terms](../docs/MDE-Unified-Features-Proposal.md)** moves from serviceProvider's root to `docs/`, as revision 2.
- **Every Aspect and Design Term is mapped:**
  - 7 overlaps merge;
  - 17 Aspects and 13 Design Terms become Features of their own;
  - 4 Aspects and 12 Design Terms become model properties.

  That's 37 Features for objects in place of 60 entries in two catalogs.
- **`appliedBy` (Target, requirements or design)** says who applies a Feature. The need stays in the requirements, the realization in the design.
- **Promises get ids** (`@feature:<id>/<promise>`), so evidence counts promises proven, not tags.
- **Rules for the work** keep compiling into Targets with their Verify and Audit.
- **The repository impact** now covers the tools, and the migration plan has a Tools phase.
- Linked from the [docs index](../docs/README.md).

2026-10-08 — 0.3.127 — The page set is read from Design.

- The Page set item reads `specs/design/page-set.md` (Method 0.3.78).
  - A page set still in its earlier place, a section of `specs/architecture/ui.md`, is partial, with where it belongs.
  - Missing, it says so.
- The diagram inventory wants the navigation diagram when the application has a user interface or a page set in `specs/design/`.
- Tested in `diagrams-and-verify.test.js` (present, partial in the old place, missing).

2026-10-08 — 0.3.126 — `mde verify` checks where the pages get their data, from the code.

- **New item: Server source (Conformance)**, with a user interface:
  - **Failed** when the application has its own backend but its frontend calls the MDE runtime (naming each file and what it does), or `SERVER_SOURCE` isn't `api`.
  - **Failed** when `SERVER_SOURCE=api` while the frontend calls the runtime.
  - **Partial** when `SERVER_SOURCE` isn't declared.
  - **Passed** for `api` with no runtime calls, or a prototype on `runtime`.
- **New item: Page set**, whether the intended pages are recorded in `specs/architecture/ui.md`.
- **Pages built reads the code, not the inventory's word.**
  - A page counts as built on the real API only if neither it nor a module it imports calls the runtime (`/data/…`, `/model`, `MDE_RUNTIME…`, the Workbench's port) (`evidence-facts.mjs` `runtimeCallers`, `projectEnv`, `hasOwnBackend`).
  - On serviceProvider this finds `services/api.js` and `vite.config.js`, and all 13 pages reaching the runtime through `services/api.js`, which the inventory reported as "api".
- **Inventory location:** read from `evidence/built/inventory.json`, falling back to `evidence/coverage/raw/implementation.json`.
- **`mde init`** writes `SERVER_SOURCE` (`runtime` for a Prototype, `api` otherwise) and `API_BASE=/api` into `.env` and `.env.example`.
- **Tests:** the failing backend app (with the file named), and api with no runtime calls passes, a prototype on the runtime passes, api while calling the runtime fails.

2026-10-08 — 0.3.125 — The navigation diagram is wanted in Design.

- `mde verify`'s diagram inventory now wants the navigation diagram at `specs/design/diagrams/navigation.md` (Method 0.3.76), no longer under `specs/architecture/diagrams/`.

2026-10-08 — 0.3.124 — The page no longer jumps to the tree's first file.

- **The cause, found with a breakpoint (`app.js`, the `popstate` handler).** The browser fires `popstate` without the Workbench's history state when only the `#fragment` changes: an in-page anchor, a table-of-contents link, or an `href="#"` link whose handler didn't stop it. The handler took that as "no page" and went Home, which opens the tree's first file.
- **Now, with no Workbench state:**
  - an address still naming the open page keeps it (only the fragment changed);
  - an address naming another page opens that page;
  - only an address with no page goes Home.
- **Checked in a browser:** a fragment change stays put; opening another page, then Back and Back again, returns to the right pages.
- **The navigation trace has no false alarms on slow clicks.** A navigation inside the user's own click or key handler isn't reported as "by itself", even when the handler outlasts the browser's few-second "user just acted" window (`services/router.js`).

2026-10-08 — 0.3.123 — The runtime plugin stays dormant until the UI invokes it.

- **The runtime already loaded only on demand:** nothing at startup, and no timers or file watching once loaded. The `/data/…` requests seen in the log came from the Entity Data window (⚡ Live), a UI action.
- **One leak is closed.** Any `/api/…` request the Workbench core didn't serve fell through to the runtime and loaded it: a typo, an old client, a stray tool. Now only the runtime's own routes wake it: its data, model and use-case routes, and its entity API `/api/<Entity>` (an entity name, capitalized). Any other `/api/…` answers 404 without loading it (`server/lazy-runtime.ts`).
- **The console says what woke it:** "runtime plugin loaded on demand, for GET /data/Equipment (<project>)".

2026-10-07 — 0.3.122 — A test report naming a missing feature file fails, instead of counting nothing.

- **The problem:** a Cucumber report whose `uri` named a feature file that doesn't exist (a file moved, a converter writing an old path) was matched to nothing. Its scenarios were counted nowhere, and nothing said why. On serviceProvider, the browser scenarios went uncounted until the agent noticed.
- **Now** `mde verify` lists those entries (`scenarios.mjs` `unmatchedReportFeatures`) and fails the Scenarios check, in plain words: "e2e.json names tests/features/e2e.feature, which doesn't exist: its 2 scenarios are not counted. Fix the path the report is written with, then run the tests again."
- Tested in `diagrams-and-verify.test.js`.

2026-10-07 — 0.3.121 — `mde verify` holds the testing baseline; the Evidence is fingerprinted; the architecture, interaction and navigation diagrams are counted.

- **The verdict counts every item, not only the checks.** It's Failed when an item failed (and `mde verify` exits 1), and Partial when any item is partial or missing. The summary names each failed item and each one short of what's wanted.
- **With a user interface** (`app/frontend`, `web`, `ui` or `client`):
  - Pages built, Specs on pages, Pages tested, and Operations tested through pages fail when the app reports no page inventory or nothing was tested in the browser.
  - A new **Screenshots** item counts the browser scenarios that left screenshots (`evidence/tests/screenshots/`), and fails with none.
- **With a database** (a `migrations` folder in the App area), the Schema check fails when no passing scenario checks storage against it, and is partial until every entity is checked. Before, it passed with a footnote.
- **Diagrams:** the inventory now wants the architecture and interaction diagrams once `specs/architecture/overview.md` exists, and the navigation diagram with a user interface. On serviceProvider that's 33 wanted, 12 delivered.
- **The Evidence Package is fingerprinted** (`cli/evidence-fingerprint.mjs`).
  - `mde verify` stamps `package.json` with `toolsVersion` and a `fingerprint` of the page and its data, and `produced-by` names the version.
  - The Evidence dashboard warns when the page was changed after the run wrote it, or carries no fingerprint.
- **Tests:**
  - an app with a frontend and no browser tests fails, with the page and Screenshots items failed;
  - without a UI, the page items aren't held to the browser;
  - the fingerprint tells an edited page or edited data apart.

2026-10-07 — 0.3.120 — A trace for the page moving by itself.

- **Reported:** while an agent changes files, the Workbench sometimes moves to the tree's first file on its own.
- **Not reproduced.** In a browser, with files added, rewritten, deleted and renamed while a file, a folder view, Work, Evidence, and the rewritten open file itself were showing, the page stayed put each time.
- **So the router now traces it.** Every change of page that no click or key caused is kept in `window.mdeNavLog` (the last 30, also in sessionStorage, so it survives a reload) and reported in the console as "navigated by itself", each with where it went, where it was, and the code path that did it (`services/router.js`).

2026-10-07 — 0.3.119 — Suggest edits in place; the annotate cursor; the review keeps its place in the tree; less repetition on a page.

- **Suggest mode.**
  - **✍ Suggest** in the document toolbar makes each paragraph, list item, cell and heading editable as plain text. The page's links don't react meanwhile, and Enter doesn't split a block.
  - **✓ Done** compares each edited block with its original word by word (`annotation-core.mjs` `textChanges`, `markupsForEdit`). Each change is saved as a markup annotation: a replace, a delete, or an insert after the word before it, or at the very start a replace of the first word.
  - The page is then rendered again from the file, with the suggestions drawn on it. **Cancel** or Esc discards the edits. The file is never changed.
  - Tested end to end in a browser: a word typed over and a word added to a list item became "Replace “oversees” with “runs”" and "Insert “ weekly” after “skills”", drawn on the unchanged file.
- **Markup refinements.**
  - A suggestion whose text another suggestion already marks isn't drawn over it; its annotation still lists it.
  - A markup's tooltip is its note.
- **The annotate cursor.** While annotating, the pointer over the page is the annotation icon (`icons/annotate-cursor.png`, 32×32), with the click point at the pencil tip. The Workbench's own controls keep their usual pointer.
- **Stepping through a review keeps its place in the tree.**
  - The tree matched the open page's path with its "./" prefix, but a review's Next and Previous open pages without it. So no row was selected, nothing was revealed, and the tree lost your place.
  - Paths now match with or without "./", for files and for folders.
- **The frontmatter box shows only what the header doesn't.** Type, title, id and name are already in the page header, so a page with nothing else in its frontmatter shows no box. One with tags, a status or aspects shows just those.
- **The review takeaway** (the page's point, at the top of a review page) appears only when it shortens a longer paragraph. When the Purpose is two sentences or fewer, it would only repeat it word for word.

2026-10-07 — 0.3.118 — The Annotate button is an icon.

- **The document toolbar's Annotate button shows the annotation icon** (a speech bubble with a pencil, `public/workbench/icons/annotate.png`, scaled to 64×64 from the 1254×1254 original, 6.5 KB) instead of the word.
  - Its tooltip says what it does: click part of the page, or select text to mark it up.
  - While annotating, the icon is ringed and highlighted.
  - The words stay as a visually hidden label, for screen readers and the existing browser tests.

2026-10-07 — 0.3.117 — Text markup in annotations; the avatar alone; the type's description on hover.

- **Mark up text without changing the file.**
  - Select text in a document, then Annotate. Choose Replace (with new text), Delete, Insert after, or Comment.
  - The change is saved as an annotation (`work/notes/`): its target is the text's block, plus the quoted text and some context before and after it to find it again.
  - The page draws it as markup: deleted text struck through in red, new text underlined in green, comments highlighted. Click a markup to open its annotation; a closed annotation's markup is hidden.
  - Left without a note, the annotation says what the change is ("Replace “A business” with “Each business”").
  - The drawing wraps each piece of text where it is, so formatting is never split and clearing restores the page exactly. It redraws only when the markups or the page change, and keeps its own changes from re-triggering the page observer.
  - In `annotation-core.mjs` (`describeTextSelection`, `applyMarkups`, `clearMarkups`, `describeMarkup`) and `views/annotations.js`.
- **The user button is the avatar alone.**
  - Who you act as (name and role) and the authorization bypass are in its tooltip, and a bypass rings the avatar in orange.
  - The header test reads the tooltip instead of the name.
- **Hovering a concept's type shows its Meta-model description.**
  - In the page header, the badge's tooltip is now "<Type>: <description>" plus "Click to open <Type> in the Meta-model"; before, it only said "View <Type> in the meta-model".
  - In the tree, each concept's type icon has the same tooltip (`typeDescriptions`, beside `typeIcons`).

2026-10-07 — 0.3.116 — Every page in a review shows where it stands.

- **The tree marks every page of the active review**, not only those already answered. A page still due shows ○ (muted) until it gets an answer (✓, !, ?, —).
  - Before, a review with nothing assessed yet ("0 of 12 assessed") showed no marks at all, so its 12 due pages couldn't be told from the rest.

2026-10-07 — 0.3.115 — The Workbench's own configuration: plugins, a site preset, and project access.

- **`workbench.config.json`** (in the folder the Workbench is started for, or `mde workbench --config <file>`) configures the Workbench for every project it serves (`src/workbench/src/server/workbench-config.ts`). With no file, every plugin is on and any project may be opened.
- **Its plugins:**
  - `changedFiles: false`: nothing is watched, so there's no changed-files list and no live refresh.
  - `edit: false`: read-only. The edit icon is hidden, and the server refuses every write (file saves, Live data, App scripts, designers) except annotations, notes, reviews and AI Assist.
  - `aiAssist`: `"demo"` answers with the prompt and calls no AI; `"off"` hides AI Assist.
  - `logs: false`: no log files, only the console.
- **Project access:**
  - `accessRoot`: only projects inside that folder are served.
  - `folders`: only those project folders.
  - The picker and the project selector list only allowed projects. Anything else, including `?folder=<path>`, answers "not found" and isn't registered.
- **The `site` preset**, from the file or `mde workbench --site`, switches every plugin off with AI Assist in demo mode. It also blocks the setup wizard and opening a folder by path.
- The [Workbench guide](../docs/workbench.md#configuring-the-workbench) documents the file. The loader has tests (`workbench-config.test.js`).

2026-10-07 — 0.3.114 — The documentation, reviewed for a first-time reader.

- **The project README is rewritten.**
  - The old one described commands, folders and links that no longer exist (`mde start`, `mde go`, `plans/`, `manifest/`, `.mde/method/boot.md`, a missing logo).
  - It now says what MDE gives you (readable Specs, a running prototype, a built application, Evidence), how the work moves (Goal, Strategy, stages, your go-ahead), and the three Strategies, with a current quick start and project layout.
  - It is illustrated with Workbench screenshots of the serviceProvider sample (`docs/assets/workbench/`).
- **Verify, audit, and review are used throughout:** [Quick start](../docs/quickstart.md), [Goals and Strategies](../docs/goals-and-strategies.md) (a new section), [Operating concepts](../docs/operating-concepts.md), and [Product summary](../docs/product-summary.md).
- **The Product summary's rigor levels are the real Strategies.** Light, Standard and Enterprise are now Prototype, Guided and Controlled. A new "Proof, not claims" section explains the Evidence.
- **[The Workbench](../docs/workbench.md)** documents:
  - the Evidence dashboard;
  - MDE Docs in the tree;
  - that each browser remembers its own project;
  - using it on a phone.
- **Quick start is rewritten** as four clean steps (install, create, tell the AI, watch and steer), with a list of what `mde init` creates.
- **The docs index:**
  - It gains an "Understand MDE" section and links the work-model page, which now says "stage" instead of "Step" and no longer reads as a correction note.
  - The workflow diagram moves to Background, noting that its stage order predates the Method.
- [Prototyping](../docs/prototyping.md) opens with what a prototype gives you.

2026-10-07 — 0.3.113 — MDE Docs in every project's tree.

- **The tree has an "MDE Docs" section**, MDE's own documentation (`mde/docs`), below Method, and below Files in a folder without `mde.json`.
  - From a source checkout it is the live `mde/docs`; from an installed package, the package's copy.
  - It is shown only when the Workbench may read it (inside the repository or the project). It is left out for MDE's own project, whose Docs section already shows it, and when a project's `workbench.json` sets its own navigation.
- **The search box's "MDE Docs" scope works:** a scope matches a tree section whose label, lowercased with hyphens for spaces, equals it.

2026-10-07 — 0.3.112 — The Workbench on a phone.

- **The side panels behave as overlays on a phone** (900px wide or less):
  - They always start closed. A remembered "open" no longer covers the page on load, and what you do on a phone isn't remembered.
  - The navigation closes once you pick a file or shortcut, and a tap on the dimmed page closes an open panel.
  - The panels hang under the header at its measured height, not an assumed 96px.
- **Nothing is wider than the screen.** Long paths wrap; images, diagrams and code fit, or scroll within themselves.
- **Fields use 16px text**, so iPhone Safari no longer zooms in when you tap one.
- **Finger-sized targets** for tree rows, shortcuts, the menu button and the right panel's tab.
- **At 600px or less:** the logo and product name give their room to the project's name, and the Evidence cards stack in one column.

2026-10-07 — 0.3.111 — Verify, audit, and review; the Evidence Package's Audit group.

- **`mde verify` reports audits.** The "Reviews" group is now **Audit**:
  - **Architecture audit** reads `evidence/audit/architecture.md` and counts the decisions audited. It falls back to the old `evidence/architecture/review.md`.
  - **One item per Audit Report** (`evidence/audit/<target>.md`), counted from its summary line, as in "3 of 4 concerns genuine (75%)". It fails on any fake and is partial when a concern was not exercised.
  - Documentation moves to Conformance.
- `evidence-facts.mjs`: `reviewedDecisions` is now `auditedDecisions`. New: `architectureAuditFile` and `auditReports`.
- **Tests.**
  - The Feature/Target test accepts `## Verify` or `## Audit` in place of `## Checks`, and fails on a leftover `## Checks`.
  - The verify and evidence-view tests use the audit names.
- **`docs/MDE_Work_Model_Project_vs_Method.md`:**
  - A Feature defines Checks (Verify) and Audit concerns.
  - Verification (script) and Audit (second agent) produce Evidence, and Review (the user) decides. The diagram shows both paths.
  - The Check class "review" is gone: a question that needs judgment is an Audit concern.
- Help and scaffold text say "the audits" instead of "the architecture review".

2026-10-07 — 0.3.110 — "Check", not "Verification Rule", in the work model.

- **`docs/MDE_Work_Model_Project_vs_Method.md`** now uses the Method's own word: a Feature defines **Checks** (its `## Checks`), and Verification runs them. "Rule" stays with the application's business rules, which the `guard` design term enforces.
  - A Check has an id (its Feature and position, such as `readable-test-data.3`) and says how it is verified: tool, run, review, or environment.
  - The Mermaid diagram now shows Target → Feature → Check → Verification → Evidence; Feature was missing.
- **The Feature examples are corrected.** Auditing, validation, security and versioning are Aspects, not Features; the examples are now engineering-for-reuse, readable-test-data, end-to-end-tests and captured-command-output.
- **New "Checks and proofs" section:** only Features have Checks. An Aspect is realized by a design term, which scenarios prove, and a Feature's Check counts and judges those proofs.

2026-10-07 — 0.3.109 — Every evidence card is a count: Have of Want (Method 0.3.70).

- **Cards show only the count,** *Have of Want unit (p%)*; the report behind the card lists the details. The README's result column shows the same count.
- **Built and tested** (was Coverage) has eight cards: API built, API tested, Backend exercised (`coverage/api.md`); Pages built, Specs on pages, Pages tested, Operations tested through pages, Frontend exercised (`coverage/pages.md`).
- **Pages come from the application's page inventory.** Pages are not designed, so the application reports the pages it generated and what each covers.
  - Pages built: those of the reported pages that exist and read the real API.
  - Specs on pages: how many of the Specs' entities, operations and use cases the built pages cover, of all of them (19, 87, 15 for serviceProvider).
  - Operations tested through pages: of the Specs' operations.
  - Until the application reports its pages, these cards say "not reported by the application".
- **Reviews count too:**
  - Architecture review: decisions reviewed of the decisions in `specs/architecture/` (each leaf section);
  - Documentation: guides written of the guides that apply (user, admin, operations).
- **Other counts:** Build counts parts built, Tests counts tests passed of tests run, Diagrams counts delivered of required. An item with nothing wanted reads missing, never "0 of 0".
- **`evidence-facts.mjs`:** new `architectureDecisions`, `reviewedDecisions` and `guideWants`; Playwright tests keep their tags, so a browser test tagged `@<use-case>` walks it.
- **Tests:** `coverage-report.test.js` (pages against wants and the inventory) and `diagrams-and-verify.test.js` updated.

2026-10-07 — 0.3.108 — Evidence cards you can copy from; the Pages card leads with what ran.

- **Dashboard cards are plain text**, selectable and copyable. Only the card's title and its "Open report ›" link to the report; the whole card used to be one link, so dragging over it dragged the link.
- **The Pages card states what is known first:**
  - the browser tests and how many passed, named when there are three or fewer: end-to-end scenarios, and Playwright tests from their JSON report;
  - the use cases walked, only when there are end-to-end scenarios;
  - the frontend code exercised.

  Only then does it say what is not counted yet, and why: "1 of 1 browser test passed (dispatcher can add a customer through the wizard) · frontend code exercised 2%; pages and their operations not counted yet: the application does not list its pages". It used to open with what it could not see, and said "0 of 15 use cases walked" beside a passing browser test.
- **`evidence-facts.mjs`:** a Playwright report's tests are read with their names, as browser tests.

2026-10-07 — 0.3.107 — Coverage by surface: API and Pages, each built and tested (Method 0.3.69).

- **Two coverage cards, one per surface, replacing Built and Tested.** Each requirement on a surface is tested, built but not tested, has failing tests, deferred to a later slice, or missed. Cards lead with what is done.
  - **API** (`coverage/api.md`): operations, use cases, rules and design terms proven through the API, then the backend code exercised. For example: "87 of 87 operations tested (100%), on 19 entities in 4 capabilities · 15 of 15 use cases · 12 of 12 rules · 32 of 32 design terms · backend code exercised 98%".
  - **Pages** (`coverage/pages.md`): the pages the application lists, built on the real API and tested in the browser, their operations, the use cases walked, then the frontend code exercised. Until the application lists its pages, the card says so.
- **Deferred or missed** comes from the current work's scope, `work/current/scope.json`: the slice, and what it defers until when and why. Without one, a requirement not built is missed.
- **End-to-end scenarios count for the pages, not the API:** those tagged `@e2e`, or using vocabulary phrases marked `surface: "ui"` (whose `{page}` names the page).
- **Wording:** test counts read "75 of 75 scenarios passed", diagrams "12 of 30 delivered (40%); to do: …".
- **`coverage-report.mjs`:**
  - new `analyzeSurfaces`, `readScope`, `writeApiCoverage` and `writePagesCoverage`;
  - `writeTestCoverage` and `writeImplementation` are gone;
  - verify removes the old `code.md`, `tests.md` and `implementation.md`.
- **Tests:** `coverage-report.test.js` rewritten (requirements, API with scope, pages from the map); `diagrams-and-verify.test.js` updated.

2026-10-07 — 0.3.106 — Coverage in two directions; evidence that says what it found (Method 0.3.68).

- **Coverage has two cards, one per direction:**
  - **Built (Specs → code)** writes `coverage/implementation.md`: each requirement, and the code that builds it per layer. Sources are the catalog's `implementedBy`, tables in the migrations, and the application's map `coverage/raw/implementation.json`. A mapped file that does not exist is a broken claim; a requirement nothing shows built is not built.
  - **Tested (tests → app)** writes `coverage/tests.md`: the requirements passing tests prove, counted by kind, then "the code the tests ran" by run and file. This replaces `code.md`, which verify removes.
- **Each card now says what it found** (from the notes on the dashboard):
  - **Build:** names the parts it built, from `tests/raw/build.json`.
  - **Tests:** counts each suite's tests, passed and failed, from its runner JSON (Cucumber, Playwright, Vitest).
  - **Tested:** breaks the requirements down: use cases, rules, operations on entities in capabilities, design terms.
  - **Schema:** says how many entities passing scenarios checked against the migrated database (a vocabulary phrase marked `checks: "storage"`), not "database not checked". A failing Schema check names its first problem.
  - **Diagrams:** counts the diagrams the Method requires against those delivered, names the missing kinds, and has its own report (`checks/diagrams.md`); it no longer just says "no DOT diagrams".
- **Verdict:** an incomplete item (partial) makes the verdict Partial, not Failed.
- **New `cli/evidence-facts.mjs`** reads test counts, build parts, the storage checks and the diagram inventory.
- **Tests:** `coverage-report.test.js` rewritten for the two directions; `diagrams-and-verify.test.js` updated.

2026-10-07 — 0.3.105 — The Evidence dashboard, and a tidy Evidence area (Method 0.3.67).

- **Workbench, the Evidence dashboard** (`services/evidence-view.ts`). Opening the Evidence area's `README.md` shows:
  - the verdict, with when and for which commit;
  - a warning when the evidence is older than the project: another commit, or files changed since it was produced;
  - one card per item, grouped Build and tests, Coverage, Conformance, Reviews, each with its status, its result, what it proves in one plain sentence, and a link to its report;
  - the open findings, blocking first;
  - the README as Markdown, one click away.
- **Workbench, the Evidence bar** on each report the package links, like the review bar: back to the dashboard, which report it is (with its status and what it proves), previous and next, "n of N".
- **Workbench, the tree:** raw tool output in the Evidence area (logs, coverage files, JSON) is hidden unless the dashboard's "Show raw tool output" is ticked (remembered in this browser). Reports, and the folders holding them, stay.
- **`mde verify`:**
  - writes the package whole as `README.md` (items grouped, each with what it proves) and as `evidence/package.json`, which the dashboard and the App view read;
  - writes each conformance check's report to `evidence/checks/<check>.md`, and removes the old folder-per-check reports;
  - lists each suite report the application writes (`tests/api.md`, `tests/e2e.md`) under Build and tests;
  - test and code coverage now report passed, partial or missing.
- **App view:** reads Build and Tests from `package.json` when there is one.
- **Tests:** new `evidence-view.test.js`; `diagrams-and-verify.test.js` updated for the new package (its expectations were out of date).

2026-10-07 — 0.3.104 — Responsive while an agent writes files; tracing re-renders.

- **One refresh at a time, and nothing else checks meanwhile.** While files keep changing, as when an agent is building the application, the Workbench used to refresh the tree and page back to back, and the annotations re-rendered on every change the refresh made; the tab could hang until the agent stopped.
  - While a refresh runs, new changes only set a flag, and the annotations don't check the page; when it returns they render once.
  - If changes arrived, one more refresh follows once the browser is idle, so clicks that waited are handled first.
- **`window.mdeMutationLog = true`** (in the browser console) logs each change in `<main>` that makes the annotations re-render: its type, the attribute, and the element (tag, id, classes). A render loop shows as the same change repeating about every 80 ms. The comment beside the observer says how to stop at the writing line: DevTools' Break on subtree and attribute modifications.

2026-10-07 — 0.3.103 — Test coverage and code coverage reports (Method 0.3.65).

- **`mde verify` writes `evidence/coverage/tests.md`** (`cli/coverage-report.mjs`):
  - one row per requirement from the Specs: use cases, guard rules, entity operations, design terms;
  - each row has the scenarios that prove it, with their last result and links, and a summary counts proven, failing, not run and without a scenario;
  - operations are read from the scenarios' steps through the Test Vocabulary (a phrase's `operation`, and `refusal` for an operation refused to a role).
- **`mde verify` writes `evidence/coverage/code.md`** from every instrumented run under `evidence/coverage/<run>/` (Istanbul `coverage-summary.json`, plus the run's `run.json`):
  - lines and branches overall and per run, against the threshold (`coverage.threshold` in `mde.json`, 80% by default), with a link to each run's HTML report;
  - the operations-by-layer matrix: API (performed by a passing scenario), Service (coverage of the code implementing the operation's design terms), DB (its table is in the migrations);
  - per-file tables, with files below the threshold marked, and what was not measured and why.
- **Evidence Package rows:** Test coverage and Code coverage now give the counts and percentages, linking to these pages.
- **Scenarios carry their steps** (`cli/scenarios.mjs`), and `cli/ui-check.mjs` exports `vocabularyParser`.
- **Spec reading:** a transition marked provisional (or future, planned) is no operation.
- **Test:** new `coverage-report.test.js`.

2026-10-07 — 0.3.102 — Review changes on request, and Close review.

- **Changes since the baseline are opt-in.** The changes panel on a review page appears only when the viewer turns on **Show changes since baseline** in the review's ⋯ menu. The choice is remembered in this browser and applies to every review.
- **Close review** in the ⋯ menu leaves the review. It closes the bar, the takeaway, the feedback panel and the changes panel, unticks the review's tree filters, takes the review out of the address bar, and brings back your own theme if the review link applied one for the session. Your feedback stays saved. "Leave review mode" in the review switcher does the same.
- **Test:** a new browser test in `review.spec.js`.

2026-10-06 — 0.3.101 — Design terms are described and verified (Method 0.3.64).

- **New Terms check in `mde verify`** (`cli/terms-check.mjs`, report `evidence/terms/report.md`). Every design term the application applies must be:
  - **described:** a `description` in plain words;
  - **implemented once:** its `implementedBy` exists (this moved here from the Reuse check);
  - **verified:** at least one scenario tagged `@term:<id>`, every one of them passing in the last Cucumber report. A scenario the report doesn't have counts as not run.

  The report lists each term with what it gives, its implementation, its verifying scenarios and its problems.
- **Reuse check:** now duplication and lines per entity only.
- **Scenarios and results, shared** (`cli/scenarios.mjs`): the feature files, each scenario's tags (the feature's included), the newest Cucumber JSON report under the Evidence area, and each scenario's last status. The Terms check, the UI check and the Workbench's feature reader all read them from here.
- **Workbench, design catalog:**
  - each term shows its description first, then its precise meaning, its implementation (linked), the scenarios that verify it with their last status (linked to the scenario), and where it is applied;
  - problems are marked on the term;
  - a summary at the top lists the terms not yet done.
- **Workbench, capability designs (and so reviews of them):** a term chip shows what it gives and its verification on hover, and is marked verified, failing or open.
- **Workbench, feature files:** `@term:` tags show as terms, with the term's description on hover, linking to the catalog.
- **Tests:** the Terms check in `reuse-and-vocabulary.test.js`, and new `design-terms-view.test.js`.

2026-10-06 — 0.3.100 — Feature files are readable in the Workbench, with their last results.

- **Feature reader** (`services/feature-view.ts`), for Gherkin `.feature` files:
  - **Readable scenarios:** the feature and its description; the Background folded; each scenario as a card with its tags, its steps (the keyword picked out, quoted values highlighted) and its data tables as tables. Scenario outlines show their Examples.
  - **Tags:** a use case's tag links to the use case; `@rule:` tags are marked as rules.
  - **Inline verification:** when the application has a Test Vocabulary, a step that is not one of its phrases is marked on the step, and a known step names its phrase on hover. It uses the same matcher as `mde verify`'s check (`vocabularyMatcher`, now exported from `cli/ui-check.mjs`).
  - **Last results:** the newest Cucumber JSON report under the Evidence area that covers the file (matched by its `uri`) marks each scenario passed, failed or not run, its Background's steps included, and shows a failing step's error. The summary counts them, with when they ran.
  - The source stays one click away.
- **Test:** new `feature-view.test.js`.

2026-10-06 — 0.3.99 — Every JSON file is readable in the Workbench.

- **Generic JSON reader** (`services/json-view.ts`), for any JSON file without a reader of its own:
  - **Tables for what repeats:** an array of records becomes a table, its columns the fields in first-seen order. An object whose values are alike records (a catalog's terms) becomes a table keyed by its keys. A sparse map of maps of plain values (`authorization.json`: entity → operation → roles) becomes one table with a row per pair, grouped by the first key.
  - **A labeled structure for the rest,** with nested parts as their own blocks, folded from the third level down.
  - **Values:** lists of plain values become chips; `yes`/`no`, numbers and links are shown as such, with everything escaped.
  - **Metadata:** fields starting with `$` (`$comment`, `$schema`) are a note above the data.
  - **Limits:** tables wider than 14 columns, or with records too unlike, stay a structure; tables are cut at 1,000 rows, and say so.
  - The JSON source stays one click away.

  A file that isn't valid JSON is shown as it is. Types with their own reader (reviews, the design catalog, capability designs, the test vocabulary) keep it.
- **Test:** new `json-view.test.js`.

2026-10-06 — 0.3.98 — Reuse and test-vocabulary checks (Method 0.3.63).

- **New Reuse check in `mde verify`** (`cli/reuse-check.mjs`, report `evidence/reuse/report.md`):
  - every design term the application applies (the catalog's defaults and every term a capability design applies) needs an `implementedBy` that exists;
  - duplicated backend code must stay at or under 5%. A block of 6 consecutive code lines (blank lines, comments and imports left out) that appears more than once counts, and the report lists each duplicated block and where it is;
  - backend lines per entity are reported as evidence.

  With no backend yet, the check has nothing to do.
- **UI and tests check:**
  - every guard a capability design names needs a rejection scenario tagged `@rule:<rule>`;
  - when `specs/design/test-vocabulary.json` exists, every step of every `.feature` file must be one of its phrases (`And` and `But` continue the previous keyword), and the report lists the steps that aren't.
- **Workbench:** the design catalog shows each term's `implementedBy`, and a new reader shows `test-vocabulary.json` as its phrases by keyword.
- **Tests:** new `reuse-and-vocabulary.test.js`.

2026-10-06 — 0.3.97 — Design in catalog terms: `mde verify` checks it, the schema comes from it, the Workbench shows it (Method 0.3.62).

- **New Design check in `mde verify`** (`cli/design-model.mjs`, report `evidence/design/report.md`). It checks that:
  - every term a capability design applies is in the catalog, applies to what it's applied to, and takes only its options;
  - every entity and operation exists in the requirements;
  - each entity is designed in its own capability;
  - every delegation names a real operation;
  - every catalog term says what it means and how it's realized, and every default is a term of the right kind.

  Terms nothing applies are listed as warnings.
- **Schema check:** an entity's storage now comes from its capability design: the naming convention, the columns its terms add (`adds`), and the design's overrides. An entity-design file's Storage View, then the entity's own, remain the fallbacks.
- **Workbench:** `catalog.json` shows each term with its meaning, options, added columns, realization and what applies it. A `design.json` shows each entity with its term chips and its operations' terms; hovering a chip shows the term's meaning, and clicking opens its catalog entry.
- **Review panel:** on a page outside the review, the panel shows just the explanation, with no answer buttons or note box.
- **Tests:** new `design-model.test.js`; one FileService assertion fixed.

2026-10-06 — 0.3.96 — Exporting a review as PDF works for any project.

- **Fix:** the PDF of a review in a project other than the Workbench's default was a one-page error: "Review not found". The browser that prints fetches the print page with no project cookie. The request's own `?folder=` had already been consumed by project resolution, so the print URL named no project. The print URL now names the review's own project.
- **Test:** a new case in `review.spec.js` covers a review in the second of two projects.

2026-10-06 — 0.3.95 — The UI check proves use cases instead of reading page specifications (Method 0.3.61).

- **`mde verify`'s UI check is rewritten** (`cli/ui-check.mjs`). Each use case is proven by a test scenario tagged with its file name (`@log-service-request`), or by a scenario for each operation it invokes (`@service-request.submit`; reads need none).
  - Tags are read from `.feature` files and from test names in `*.test.*` and `*.spec.*` files, for example `it("... @add-customer")`.
  - The report lists, for each use case, what proves it or what to tag.
  - Page specifications left in `specs/design/pages/` are reported as no longer used.
  - The check no longer reads page specs or a UI catalog.
- **Not changed yet:** the Workbench still opens and renders page specs when a project has them; they are inert in a project without them.
- **Tests:** `ui-check.test.js` is rewritten.

2026-10-06 — 0.3.94 — Export a review as PDF: the findings, or the full review with its findings, each with a table of contents.

- **New items in the review bar's ⋯ menu:**
  - **Export findings (PDF):** a cover, a table of contents, then the feedback grouped by answer, each with its note.
  - **Export full review (PDF):** a cover, a table of contents with each page's status, then every page of the review in reading order, as the Workbench shows it (workflow swimlanes and data-model diagrams included), each followed by its finding.

  The cover has the title, purpose, scope, progress and the answers counted. Links between pages of the review point inside the PDF; links elsewhere become plain text. **Findings as Markdown** stays.
- **How it is made:** the server serves the review as a printable page (`GET /api/reviews/<id>/print?kind=findings|full`). The Chrome or Edge already installed on the machine (or `MDE_PDF_BROWSER`) prints it to PDF, headless (`GET /api/reviews/<id>/pdf`, in `services/review-print.ts`); nothing is bundled. Without such a browser, the print page opens for the browser's own Save as PDF.
- **Test:** a new case in `review.spec.js`.

2026-10-06 — 0.3.93 — Next and Previous show the page in the tree; tree hover descriptions work.

- **Fix:** the tree now shows where you are. Moving through a review with Next or Previous, or opening a page from a link or with back and forward, opens its folders. Before, the page was not scrolled into view, so it could be off-screen; now it is.
- **Fix:** hovering a concept in the tree showed no description. The tree's concept list passed on only each concept's type and name, so the description from 0.3.92 never reached it.
- **Test:** a new case in `review.spec.js`.

2026-10-06 — 0.3.92 — A review has a purpose, a summary at its end, and Mark complete; hovering a concept says what it is.

- **The review bar names its review:** it shows the review's title and purpose, which you can set when creating or editing a review. It is also where you switch reviews (or leave review mode), so the header's review picker is hidden while a review is active. The bar stays while you leave the review: a page outside it reads "Not part of this review", and ‹ › bring you back.
- **The review's summary page** (`work/reviews/<id>.json`, opened by **Finish review ›** on the last page, or **Review summary** in the ⋯ menu) lists:
  - the review's purpose;
  - the answers counted;
  - the feedback grouped by answer, in reading order, with notes, with "Needs change" and "Needs clarification" first;
  - what is not reviewed yet.

  It offers **Mark review complete** (then **Reopen review**) and **Continue reviewing**, which opens the first page not yet reviewed.
- **Hover descriptions:** hovering a concept says what it is, both in the tree and on links between specs, for example "Dispatcher (role): The Dispatcher is a staff member responsible for…". The text is the concept's frontmatter `description`, otherwise the first sentence of its Purpose, Goal or Definition, read from the scanner's cached parse.
- **Fix:** saving an answer no longer refreshes the Workbench. Each answer writes `work/reviews/<id>.json`, which triggered a live reload that rebuilt the tree, so the reviewer lost their place and the status icons. Review files are now the Workbench's own writes, like the annotation notes.
- **Tests:** the browser test `review.spec.js` covers the purpose, the bar off-review, Finish review, the summary and Mark complete. `FileService.test.js` covers the summary page.

2026-10-06 — 0.3.91 — The review bar moves into the header; the feedback moves into the right panel.

- **Header bar:** the review bar sits in the Workbench header, before the review picker. It shows previous and next, *n / N*, the page and its capability, progress, and an options menu (⋯) with **Copy link** and **Export findings**.
- **Right panel:** the Review section is **Your feedback**: the four answers as buttons (choosing the selected one again clears it), the note, and **Next page**, with the two tree filters below.
  - The status select is no longer shown, and the duplicate previous/next is gone.
  - "Changes in this page" no longer repeats in the panel; the changes still show as the banner on the page.
  - On a page outside the review, the panel says so and its controls are disabled.
- **Takeaway:** stays at the top of the page.
- **Export findings:** `GET /api/reviews/<id>/export` returns the review's findings as Markdown, downloaded as `<id>-findings.md`. It contains:
  - the answers counted;
  - then each page needing change or clarification, with its note;
  - then the pages that look correct or don't apply;
  - then those not reviewed.
- **Removed pages:** a page whose file was removed since the review began no longer counts, unless it holds a finding, which keeps the finding. The counts agree everywhere: 68, not 96, on serviceProvider.
- **Fix:** the "Show only review pages" checkbox lines up with its label.
- **Tests:** the browser test `review.spec.js` is updated, and an export test is added to `ReviewsService.test.js`.

2026-10-06 — 0.3.90 — Review UI: a page in a review reads like a review.

- **Review chrome:** while a review is active and the open page is one of its pages, the page carries:
  - **a review bar:** previous ‹ and next ›, *n / N* in the review, the page's title and capability, progress, and Copy link;
  - **the page's takeaway:** the first lines of its Goal or Purpose, or else its first paragraph;
  - **a findings card:** Looks correct, Needs change, Needs clarification or Not applicable, a note, and Next page. Choosing the selected answer again clears it. It saves through the Details widget's own controls, so there is still one save path.
- **Reading order:** pages are read top down instead of alphabetically: the domain, the roles, then each capability (overview, workflows, use cases, then each ABE with its Primary Entity first), then the diagrams, architecture, design and app (`ReviewsService.readingOrder`, returned as the review's `order`).
- **Show only review pages:** a filter that limits the tree to the review's pages, next to "Show only modified".
- **Review theme:** a reading layout with one centred column, a navy review bar that stays in view, the takeaway as a callout, and the findings as a card (`themes/review.css`). Choose it in Theme, or a review link applies it for the session without changing the saved choice.
- **Review links:** `?review=<id>&scope=1&modified=1&theme=review` opens the review with those filters and theme, on its first page when the link names none. Copy link builds one.
- **Review options:** a review stores `options` (`scopeOnly`, `modifiedOnly`, `theme`), which a link without those parameters applies.
- **Tests:** in `ReviewsService.test.js`, and a new browser test, `review.spec.js`.

2026-10-06 — 0.3.89 — A capability overview shows its workflows and data model; oversight roles read everything.

- **Capability overview:** a capability overview shown in the Workbench draws each workflow it links under Workflows, from the workflow's Steps table, with the links rewritten to the overview's folder. It also draws the Mermaid diagram of the page it links under Conceptual Data Model. Nothing is copied into the overview's file.
- **`mde authorization`:** a role whose spec declares `reads: all` reads every entity (Method 0.3.60).
- **Tests:** in `workflow-diagram.test.js` and `authorization-cli.test.js`.

2026-10-06 — 0.3.88 — Authorization derived from the use cases, workflows drawn from their Steps, and entity design read from `specs/design/` (Method 0.3.59).

- **New `mde authorization [project] [--check]`** (`cli/authorization.mjs`): writes `specs/design/authorization.json` from the use cases. A role may run an operation when it is an actor of a use case that invokes it, and may read an entity when it is an actor of a use case that touches it. It lists use cases that are a single operation, or that invoke an operation the entity does not declare.
- **New Use cases row in `mde verify`:** the file is current, and every use case invokes more than one operation. Report: `evidence/use-cases/report.md`.
- **Runtime:** reads `authorization.json` (`meta-model/authorization-file.ts`).
  - An entity the file names gets exactly its grants; an operation the file does not list is denied to every role.
  - An entity the file doesn't name keeps its spec's Authorization table, as before.
- **Workflow diagram:** the Workbench draws a workflow from its Steps table (`services/workflow-diagram.ts`). It shows one lane per role and the steps in order, each with its state, and every item links to what its cell links. The diagram is drawn on view and never stored, and it goes through the SVG sanitizer.
- **Reserved folder:** `workflows/` inside a capability is reserved, so it is never read as an ABE. This applies to the runtime, `mde verify`, and the tree.
- **Schema check:** reads an entity's Storage View from its design file, which is the same path under `specs/design/`, and falls back to the entity's own file.
- **New tests:** `authorization-cli.test.js`, `workflow-diagram.test.js`, `runtime/test/authorization-file.test.js`, and a design-file case in `schema-check.test.js`.

2026-10-06 — 0.3.87 — A linked SVG is clickable in the Workbench.

- An SVG whose items link to specs is shown inline instead of as an image, so each item opens its spec. Example: the illustration a workflow embeds (Method 0.3.58). This applies whether the SVG is embedded in a Markdown spec or opened directly. An SVG without links is still an `<img>`.
- **Links:** they are written relative to the SVG's folder. When the SVG is embedded, they are rewritten to the embedding spec's folder, and the doc viewer's link handling opens them in the Workbench. Hovering an item outlines it.
- **Safety:** inlining goes through an allow-list (`services/svg-inline.ts`), like the Markdown HTML sanitizer.
  - No script, event handler, `foreignObject`, image, or external URL survives.
  - A link may only be a relative path or an anchor inside the SVG.
  - The SVG's ids are prefixed, and its `<style>` rules are scoped to its own root, so it cannot restyle the Workbench.
- New tests in `svg-inline.test.js`.

2026-10-06 — 0.3.86 — A folder with a README can be closed again.

- **Fix:** closing a folder that has a view or README also opened that page, which is inside the folder, and revealing the page reopened the folder at once. So the folder could not be closed. Common in projects whose folders all have READMEs, such as industry-patterns.
  - A folder the user closes now stays closed while the same page is shown.
  - Moving to another page reveals folders as before, so a link into a closed folder still opens it.
- Browser test: `tree.spec.js` "tree close".

2026-10-06 — 0.3.85 — `mde verify` reads entities in ABE folders.

- **Fix:** the UI and schema checks read entities only from `specs/requirements/entities/`. With entities moved into ABE folders, every page action failed with "there is no entity", and the schema check found no entities. Both now read each ABE folder too (`cli/entity-files.mjs`, the same folder rule as the runtime).
- **The UI check:**
  - A catalog Page cell may be a link to the page spec (`[x](pages/x.md)`). Such cells had all been "no row".
  - An operation named `**AssignSkill**` is `assign-skill`, as the check's own rule says.
- **The schema check** accepts the Method's new `aspect: <name>` column marker.
- On serviceProvider, `mde verify`'s UI problems went from 222 to the genuine ones: operations with no test scenario.
- New tests in `ui-check.test.js` and `schema-check.test.js`.

2026-10-06 — 0.3.84 — The Work view leads with the goal.

- **Fix:** the Work Summary's Goal box showed `GOAL — ---` with the goal file's raw frontmatter beneath it. It took the frontmatter's first line for a title, and found no `## Goal` section in the Method's `goal.md` (`# Goal`, then the sentence).
  - The frontmatter is now left out.
  - The goal is the `## Goal` (or older `## Objective`) section's first paragraph, else the first paragraph after the title. It leads the box, set larger.
  - The box opens only when `goal.md` says more than its goal, and the goal sentence is not repeated inside it.

2026-10-05 — 0.3.83 — The tree is fast again on a real project.

- **Fix:** since the tree gained concept icons (0.3.75), every tree request rescanned the whole project for concept types and re-read the Meta-model's type icons. That took 3–4.6 seconds per request on the HR test bed; the page asks for the tree often, so the Workbench crawled and the test bed's browser tests timed out.
  - The concept scanner now keeps each file's parsed result while its modification time and size are unchanged, so a rescan reads only changed files.
  - The type icons are read once per project.
  - A tree request now takes about 75 ms after the first (1.1 s).

2026-10-05 — 0.3.82 — The runtime's execution rewritten: one engine, a JSON store, one HTTP API; the model loader isolated.

- **The engine** (`runtime/src/engine/`) runs every read and change to an application's records.
  - A change is worked out on a copy, checked, then stored in a transaction with its history; a refusal leaves nothing changed. The checks are required values, references, a key already in use, constraints, preconditions, and authorization.
  - A use case's steps run as one transaction.
  - Refusals carry their status (400, 403, 404, 409); anything else is a fault and answers 500 with a generic message, the details logged.
- **The 13 defects from the code review are fixed**, each pinned by a contract test:
  - list filters on numbers and booleans;
  - a duplicate id overwriting a record (now 409);
  - a refused update or transition left half-applied;
  - clearing a required attribute;
  - deleting a still-referenced record (now 409);
  - ids needing encoding on `/api`;
  - a use case not rolled back;
  - roles matched case-sensitively;
  - a display cycle crashing labels;
  - internal faults returned as 400;
  - no request body limit (now 1 MB, 413);
  - `.env` readable through the runtime.
- **The JSON store** (`runtime/src/store/`) is storage only: records and history as copies, savepoint transactions, and an atomic write of `data.json` after each committed transaction. The `Store` interface is where an SQL store (PostgreSQL or SQLite) plugs in later.
- **One HTTP API** (`runtime/src/http/routes.ts`): `/data` and `/api` share one implementation. The unused `/files/*`, `/artifact-detail` and `/database/status` routes are gone.
- **Removed:**
  - the old in-memory and PostgreSQL stores, and the PostgreSQL schema generator (`MDE_PERSISTENCE=postgres` now says the SQL store is not available yet);
  - the unused `App`/`Entity`/`Process` classes.
  - Runtime source: about 2,430 → 1,700 lines.
- **The model loader is isolated** (`runtime/meta-model.ts`). It depends on nothing in the engine, store, or HTTP layer, and gains the rule conditions and the capability exports. The Workbench now imports only the runtime's boundary files (`meta-model.ts`, `engine.ts`, `store.ts`, `api.ts`).
  - The Workbench's own design data (notes, the ERD layout, page layouts and definitions) moves to `workbench/src/design-data/`.
  - App Classes are looked up in a folder the caller names, no longer a fixed path inside the MDE repository.
- `runtime/architecture.md` describes the new layers.

2026-10-05 — 0.3.81 — The runtime's contract, written as tests before its rewrite.

- **`src/runtime/test/contract/`**: the runtime's HTTP contract as 41 scenarios (`SCENARIOS.md`), tested through the Workbench server against a model of Markdown and JSON entities (in an ABE folder and the legacy folder), use cases, and a seed with readable ids.
  - **28 contract scenarios** cover what the Entity Data window, generated pages, and the Method rely on: reading, filtering, creating, updating, deleting, operations and transitions, both APIs, use cases, authorization, labels, history, persistence, and the seed. They pass today.
  - **13 bug scenarios**, one per defect in the code review, fail today and are marked `todo` until the rewrite:
    - number and boolean list filters;
    - a duplicate id overwriting a record;
    - a refused update left half-applied;
    - clearing a required attribute;
    - deleting a referenced record;
    - a constraint-refused transition left applied;
    - encoded ids on `/api`;
    - a use case not rolled back;
    - role case;
    - a display cycle;
    - internal errors returned as 400;
    - no body limit;
    - `.env` readable through `/files`.

2026-10-05 — 0.3.80 — Clearing the tree filter restores the user's folders exactly; tests for ABEs, the Entity Data window, and the tree.

- **Fix:** clearing the tree filter re-opened the folders of the selected file and saved them as the user's own. The filter's renders now mark the selection without revealing it.
- **Tests:**
  - `abe-runtime.test.js` (Node, through the server): entities read from ABE folders and from `requirements/entities/`; a relationship across ABEs; the Relationships table's role, kind, and cascade; descriptions; the seed loading across ABEs; `/capabilities` ABEs; the tree's ABE folder, Primary Entity first, and concept icons.
  - `browser/entity-data.spec.js`: the window's capability and ABE groups with the Primary Entity first and bold; the description under the name; the record and its System details; the URL following the entity; the ABE and conceptual data models.
  - `tree.spec.js`: the ABE folder icon and the bold Primary Entity first.
  - All share the fixture `support/abe-fixture.js`.

2026-10-05 — 0.3.79 — The tree shows ABEs: their icon, and the Primary Entity first.

- In the tree, a folder directly inside a capability folder (other than `use-cases/`, `business-rules/`, `events/`) is an ABE and shows the 🧱 icon. Its Primary Entity, the entity spec named after the folder, is listed first and in bold, and its tooltip says "Primary Entity". `/api/tree` marks the folder `type: "abe"` and the file `primary: true`.

2026-10-05 — 0.3.78 — The runtime reads entities in ABE folders, and Relationships tables; the Entity Data window shows ABEs.

- **Entities in ABE folders.** The runtime reads entities from every ABE folder (`specs/requirements/capabilities/<capability>/<abe>/`) as well as `specs/requirements/entities/`, unless `workbench.json` configures the folder.
  - Entity names resolve across folders, so a relationship may cross between ABEs.
  - The relationships one entity implies on another are derived once all are loaded.
- **Relationships tables** (Method 0.3.53) are read exactly. A `1` or `0..1` row becomes a reference (required for `1`). Each row's role, kind, and cascade are kept (`relationshipSpecs`) and carried onto the related entity's relationship. The cascade is recorded, not applied. Bullets are still read.
- **`GET /capabilities`** gives each capability its `abes` (id, Primary Entity, entities, its `erd-<abe>.md`). A capability's entities are its ABEs' entities, then any its overview links under `## ABEs` or `## Entities`. The requirements folder is now explicit in the context rather than derived from the first entity folder.
- **Entity Data window.** A capability with ABEs lists each ABE (🧱, linking its logical data model), with its Primary Entity first and in bold. The conceptual data model leads the list.
- New tests: `src/runtime/test/entity-relationships-table.test.js`, plus ABE cases in `capability.test.js`.

2026-10-05 — 0.3.77 — The tree filter's type list lines up its icons too.

- The type list is now a small list box (a button and a list) instead of a `<select>`, whose plain-text options could not line up emoji. Each option has the tree's fixed-width icon slot (empty for "All types"), its name, and its count on the right. Keyboard: ↓/Enter/Space opens it, ↑/↓/Home/End move, Enter chooses, Esc closes. A click outside also closes it.

2026-10-05 — 0.3.76 — Tree: icons in a fixed column, names aligned left.

- Every file row has a fixed-width icon slot, empty when the file is not a concept, so names line up. Names are left-aligned. They had been pushed to the right by the row's `space-between` layout.

2026-10-05 — 0.3.75 — The tree shows each concept's icon and can be filtered by name and type.

- **Icons.** Each concept file in the tree shows its type's icon from the Meta-model (📦 entity, 🎯 use case, 👤 role, …). Hovering shows the concept's name and type.
- **Tree filter**, above the tree: **Find by name…** and a **type** list.
  - Names match the concept's title as well as the file name.
  - The type list offers only the types present in the project, with their icons and counts.
  - The tree keeps only the matches and the folders leading to them, all open, with the match highlighted and a count ("7 matches").
  - Choosing a type alone lists every concept of that type in place. A folder whose name matches keeps its contents.
  - Clearing the filter (Esc or ×) restores the user's own open folders and scroll, which the filter never saves over.
  - `/` focuses it from anywhere; Enter opens the first match, and ↓ moves to it.
- **`/api/tree`**: each concept file gains `type`, `title`, and `icon` (from the project index and the Meta-model's type icons), and the payload gains `types`, the types present with their counts and icons.
- Browser tests: `tree.spec.js` gains "tree filter".

2026-10-05 — 0.3.74 — A hook for tracing tree clicks.

- **`treeNodeClicked(kind, path, nodeId)`** in `components/tree-nav.js` is called first on every click on a tree folder or file, before the node opens. Put a breakpoint there to trace a click from its start. `window.mdeTreeClickLog = true` logs each click to the console.

2026-10-05 — 0.3.73 — The Workbench no longer shows entity data or runs use cases in place.

- **Entity data only in its window.** The Workbench's in-place entity data view is gone. ⚡ **Live ↗** on an entity always opens the Entity Data window, and the button no longer toggles between Live and Definition.
- **Use-case walkthrough removed** (`views/use-case-run-view.js` and its styles), along with ⚡ Live on use-case documents. Use cases are tried in the application's own pages, as wizards ([use-case wizards](../method/features/ui-design/use-case-wizards.md)). The runtime's use-case API stays for those pages.
- A location remembered from those views (`entity-data:` or `use-case-run:`) now opens the home page.
- Docs: the Workbench guide's Live section describes the Entity Data window; prototyping says use cases are tried in the generated pages.
- Browser test: display.spec checks that a use-case document has no Live button.

2026-10-05 — 0.3.72 — Entity Data: entities by capability, each led by its data model; a description under each entity.

- **Grouped by capability.** The Entity Data window's list groups entities under the capabilities that name them, from each capability overview's `## Entities` links. An entity in several capabilities appears in each, and one in none is under Other. Each group starts with **◇ Logical data model**, which shows the capability's data model in the middle (its `erd-<capability>.md`, else `erd.md`), with its Mermaid diagram drawn. The URL then carries `?diagram=`.
- **Descriptions.** Each entity's title is followed by a brief description: the spec's frontmatter `description`, else the first paragraph of its Purpose.
- **Runtime.** `/model` gives each entity its `description`. A new `GET /capabilities` lists each capability's id, title, purpose, entities, and data model page, read fresh on every call.
- New test: `src/runtime/test/capability.test.js`.

2026-10-05 — 0.3.71 — The Entity Data window uses its width, shows System, and drops the entity dropdown.

- **Width.** The record pages now fill the window's middle column. They had been squeezed into a narrow column by the Workbench's own `main` layout rule.
- **System panel** on the right: the selected record's key, audit fields, history, and designer notes. It is the Workbench's System tab, without its tabs, and it follows the record shown, including the one Profile selects by itself.
- **No entity dropdown.** The heading now just names the entity; the window's entity list moves between entities. The deferred live-data tests use the list.

2026-10-04 — 0.3.70 — Entity Data opens in its own window.

- **The Entity Data window** (`/entity-data.html?folder=…&entity=…`), the first step in separating the runtime's views from the Workbench.
  - ⚡ **Live ↗** on an entity opens the entity's data in a window of its own, and every Live click reuses that window. The spec stays open in the Workbench.
  - Its left side lists the project's entities, with the current one marked. Its right side is the Workbench's own entity data view (Profile/Grid, related records, read-only/edit, operations).
  - Its URL follows the entity, view, record, and mode, so it can be reloaded or bookmarked.
  - It acts as the user and role set in the Workbench, shown at the top left and updated when they change.
- Use cases keep their in-place walkthrough for now.
- The entity data view can now be hosted outside the Workbench: its hooks are optional, and it reports each route (`onRoute`) and can be told to move (`navigateEntity`).
- Browser tests: display.spec checks the window (its URL, the marked entity, the records). The deferred live-data.spec follows the window.

2026-10-04 — 0.3.69 — Docs: one index, stale material retired, installation and developer guides current.

- **Index.** `docs/README.md` now lists operating-concepts and the developer guide. The MDEX-era Entity Class and layout-editor documents, and two working records (the aspects comparison and the Feature catalog review), move under Background.
- **Removed.** `docs/workflow.md`, which restated goals-and-strategies, and its old diagram (`workflow.png`). Goals and Strategies gains a Commands section: the AI commands (`/proceed`, `/verify`, `/review`, `/release`) as distinct from the CLI. `docs/to-do.txt`, which held working notes, moves to `work/`.
- **Installation.** Projects have `evidence/`, not `verification/`. The release requirements are a status table: everything is done except testing on each operating system and publishing to npm. A note lists what `mde update-app` does not yet bring to an existing project: the Claude Code commands, `CLAUDE.md`, `.env`, and moving old diagrams.
- **Developer guide.** It gains:
  - the `node --watch` Workbench loop, and why a build stops a running Workbench;
  - `MDE_WORKBENCH_PORT`;
  - `test:coverage` and `test:method` (a real agent, real cost);
  - the tests' own registry;
  - recompiling the Targets after a Feature changes.

2026-10-04 — 0.3.68 — Docs: a Workbench guide; the quick start and prototyping brought up to date.

- **[The Workbench](../docs/workbench.md)**, new. It covers:
  - the screen;
  - reading the project, and the folder views;
  - Live (Profile and Grid, read-only and edit, use-case walkthroughs, Set user and Bypass authorization);
  - the App view (Start, Launch, Build, Test, accounts), which is a prototype's home;
  - feedback (Annotate, Reviews, AI Assist with Pop out and Dock);
  - ports in `.env`;
  - what to do when something looks wrong.
- **Quick start.** It now lists what `mde init` creates (including `CLAUDE.md`/`AGENTS.md`, the Claude Code commands, and `.env`), starts the work with `/proceed`, and puts proof in Evidence rather than Work.
- **Prototyping.** Step 1 now draws on the industry patterns, and its diagrams are one page each. After step 2 you try the prototype in Live, acting as each role. Step 4's pages are started from the App view and use a role menu instead of a sign-in.
- **Product summary.** The Workbench is no longer called optional: a prototype runs in it.

2026-10-04 — 0.3.67 — Use cases under a capability run in Live.

- **Use cases by capability.** The runtime now reads use cases under their capability (`specs/requirements/capabilities/<capability>/use-cases/`) as well as from `specs/requirements/use-cases/`, as the Method's Use Case location allows. An application organized by capability, like serviceProvider, had no use cases in Live. A use-case folder set in `workbench.json` still replaces both.

2026-10-04 — 0.3.66 — Ports come from the project's .env.

- **`mde init`** writes `.env.example` (committed) and `.env` (this machine's, now in `.gitignore`), each listing the project's ports: `MDE_WORKBENCH_PORT=3091`, `WEB_PORT=5173`, `API_PORT=3000`. An existing file is kept, and an existing `.gitignore` gains `.env`.
- **The Workbench's port** is `--port`, else `MDE_WORKBENCH_PORT` (from the project's `.env` or the environment), else 3091. Likewise `MDE_WORKBENCH_HOST`. It no longer takes `PORT`/`HOST`: the project's `.env` it loads may set those for the application's own servers, which would start the Workbench on the API's port.
- **The App view** gives an application's scripts its project's own `.env`, whichever project the Workbench was started with. Launch reads `"mde": { "url" }` with its `${VAR}`s from that `.env` (`http://localhost:${WEB_PORT}`), or uses `WEB_PORT` alone when no address is declared.

2026-10-04 — 0.3.65 — The App view tells an application's scripts where the runtime is and which project is theirs.

- **Runtime address and project for `mde:` scripts.** When the App view runs `mde:start`, `mde:build`, or `mde:test`, the script gets `MDE_RUNTIME_URL` (the Workbench's own address, as the browser reached it) and `MDE_PROJECT` (the application's folder), with `VITE_` copies so a Vite frontend sees them. A prototype frontend started from the App view thus calls the right runtime for the right project, as the Method's Prototype step 4 now requires.

2026-10-04 — 0.3.64 — The Workbench opens in about a second again: the project registry stops growing on every request.

- **Project registry.** Every request (static files included) resolves its project, and resolving a project's path re-registered it: read every file in `~/.mdex/registry`, then appended a line. The registry grew by a line per request (6.7 MB on this machine), and reading it took about 100 ms per request; opening the Workbench, about 90 requests in sequence, took about 10 seconds, and the popped-out AI Assist window showed the bare shell until it finished. Now a registered path resolves without writing (its last-seen time, the picker's order, is refreshed at most every five minutes); the listing is cached until the registry folder changes; and a registration replaces its file with a single line, so existing files shrink the next time their project is registered.

2026-10-04 — 0.3.63 — Entity data: related records under the list.

- **Profile view layout.** The selected record's related-record panels (one per child relationship) now sit in the left column under the record list, and the right pane holds only the record itself, so a record's fields and its related records are seen side by side.

2026-10-04 — 0.3.62 — The tree keeps its scroll position across a reload.

- **Tree scroll after a reload.** After a browser refresh the tree sometimes came back scrolled to the top. The startup rebuild's notice could start a second tree load while the first was still fetching; the second took the first's "Loading…" placeholder for a tree, captured its scroll of 0, and restored and saved that after the first had restored the real position. The placeholder no longer counts as a tree. The browser test of it failed about one run in eight under load; it passed 32 of 32 after the fix.

2026-10-04 — 0.3.61 — The acceptance test reads more ways of naming a stage's state.

- **Acceptance scoring.** The Status check now accepts a stage awaiting the user's review ("Showing to user for review"), not only passed, failed, blocked, in progress, or done.

2026-10-04 — 0.3.60 — A Method acceptance test; new projects send Claude Code to the bootstrap.

- **Method acceptance test** (`npm run test:method [scenario…]`): each scenario in `acceptance/scenarios/` creates a fresh project with `mde init`'s createApp, says its turns (`/proceed`, …) to the Claude CLI in that project in one headless session, and scores what the agent left: `method/` untouched; `work/` holding only what the Method allows; Status naming the stage and recording the approvals; entity specs that declare their type, that the runtime reads, with every attribute written read as one; the seed loading every record; diagrams in their sections' `diagrams/` folders, rendered and current. It writes `acceptance-report/<run>/<scenario>/` (report.md, results.json, each turn's transcript, cost and time) and keeps the project in `.acceptance/`. It runs a real agent, so it is not part of `npm test`. `MDE_ACCEPTANCE_MODEL` chooses the model. The first scenario: a field-service prototype in three `/proceed` turns.
- **The Method's commands work in Claude Code.** Typing `/proceed` in a new project answered "Unknown skill: proceed": the commands were pages in `method/commands/`, not commands Claude Code knows. `mde init` now installs each as a Claude Code command (`.claude/commands/<name>.md`) that sends the agent to its page in the Method, with what the user typed after it. The acceptance test's first run found this.
- **CLAUDE.md.** `mde init` wrote AGENTS.md, which tells an agent to read the bootstrap, but Claude Code reads CLAUDE.md, so it could start work without the Method. New projects get a CLAUDE.md too (one the folder already has is kept, with the bootstrap line added).

2026-10-04 — 0.3.59 — `mde init` and the setup wizard name `/proceed`.

After creating a project, `mde init` and the setup wizard tell you to say `/proceed` (the Method's one command for starting and moving the work forward, which replaces `/start`), and point at `method/commands/proceed.md`.

2026-10-04 — 0.3.58 — Annotations: a render loop, lost edits, and wrong-project deletes fixed; tested end to end.

Fixes:
- **A render loop.** With an annotation on the page, the Workbench rebuilt its markers about every 80 ms, forever: rendering rewrote the note count (outside the annotation UI), which the page's change observer took for a change, which rendered again. Rendering now writes only what changed, and the count is part of the annotation UI. With a review open, the same loop reloaded the page-review form, overwriting what the reviewer typed; the form now loads when the page changes.
- **Edits that erased others' annotations.** Editing, closing, or reopening an annotation replaced the whole annotations document with the tab's own copy, erasing any annotation another tab (or the AI) had added meanwhile, and bringing back one deleted meanwhile. A change now updates that one annotation (`PATCH /api/annotations/<id>`: only the fields sent; a replaced or removed screenshot takes its old image file with it). Replacing the whole document is still accepted.
- **Deletes in the wrong project.** A delete (and a screenshot's image) did not name its project, so with two projects open in two tabs it went to the one the project cookie named. Every annotation request names its project.
- **Messages that vanished.** Every render cleared the annotation status line, so "Screenshot captured.", "not supported", and save errors disappeared at once; they now last (an error until the next action).
- **Annotate annotated itself.** Clicking Annotate to turn annotation mode off was taken as the element to annotate, opening the editor on the button.
- **The editor named no target.** It read fields a target does not have; it shows the element and its text ("<h3> “Scope”").
- Removed dead code: the Details list's inline save/cancel handlers (it renders no inline editor) and an unused helper in annotation-core.

Tests: a Node suite for /api/annotations (create, update one field at a time, validation, screenshots stored, replaced, removed, and served, removal, persistence across a restart) and a browser suite that annotates through the UI: clicking an element, the editor (save, empty note, cancel, edit, close/reopen, delete), markers placed at their element and surviving a reload, the Details list and the list view, screenshots (with a fake screen capture; cancelled and unsupported capture), a refused save, two tabs editing at once, two projects, and the page staying quiet when idle.

2026-10-04 — 0.3.57 — Core browser tests and coverage; the bugs they found.

Testing:
- `npm run test:coverage` runs the Node tests and the browser tests with V8 coverage and writes one report (coverage-report/: index.html, coverage-summary.json/.md, lcov.info): Chromium's coverage of the Workbench client and Node's of the server, runtime, and CLI, merged per file (monocart-coverage-reports, a dev dependency). Specs import `test` from test/browser/fixtures.js, which takes each page's coverage.
- New browser suites for the core: the tree, the viewer, navigation between nodes, the Changed files panel, the project selector and picker (on the real multi-project server), and a "real project" suite that runs against a full project (the test bed, C:/mde/ws/hr-testbed or MDE_TESTBED, copied per test): every document opens, every link leads to a file, every folder opens.
- The Live data tests are written but deferred (`test.describe.fixme`) until the data views settle. A request the browser abandons (net::ERR_ABORTED) no longer counts as a page error.

Fixes:
- Links in documents: a link to a heading in another file (`glossary.md#order`) failed to open; it opens the file at the heading. A link up a folder (`../design/x.md`) kept its `..`, so the tree did not select the file and the URL was wrong; links are resolved, `%`-escapes decoded.
- The tree: its scroll position was lost on reload (a second load at startup saved 0 over it); a file opened by a deep link, a document link, or back/forward is now revealed, its folders opened (the landing page still leaves every folder collapsed on a first visit).
- A file of an unknown kind that holds binary data is shown as a binary file, not decoded into garbage.
- Changed files: an entry opens its file when clicked; a folder is no longer listed as a changed file.
- The Live view: a rebuild (any file change, including the data file a save writes) replaced it with "Could not open file"; it is left as it is. A data list filtered on the page's `?folder=` and came back empty; lists filter only on the entity's attributes. A view no longer asks for file details it cannot have (404s).
- The project picker and switcher: a missing folder inside a project was registered as a project of its own; it is refused.
- Removed dead code with no way in: the tree's expandAll/collapseAll, the viewer's agent-panel launcher and rules-category view, and page screenshots from `/api/status/project` (no such endpoint; every UI catalog view logged a 404).

2026-10-04 — 0.3.56 — The Guide and auto-pilot are removed; switching menus works again.

- **Guide and auto-pilot removed.** `guide.js` (the Guide strip, the onboarding story panel, the setup and run monitor) called thirteen endpoints (`/api/guide`, `/api/goals`, `/api/onboarding/*`, `/api/setup/*`) that no longer exist on the server, so none of it could work; every page load also asked for an auto-pilot status that always failed. It is deleted with its hooks in the shell and its styles (73 classes).
- **Switching menus.** Choosing another menu (Work, Specs…) called `loadStoredMenuView`, a function that did not exist, so the menu's view never opened. A menu switch now opens the menu's first file, or Home.

2026-10-04 — 0.3.55 — The List and Split data views are gone.

An entity's data is shown as a Profile (the default) or a Grid. The List view (a plainer Grid) and the Split view (a Profile with tabs) are removed, with their code and styles. A saved page, an entity's default view, or a link that still names one opens its successor: a List as a Grid, a Split as a Profile; the runtime normalizes them on load (`normalizeEntityView`), and a page created or changed with an old name is stored with the new one. A Profile page gets the list and detail panels a Split page had.

2026-10-04 — 0.3.54 — Workbench review, continued: the business-rule AI endpoints are gone.

- `POST /ai/interpret-rule` and `POST /ai/test-rule`, with their service methods and `extractJson`, served the retired designer's Business Rules tab; nothing calls them any more.
- AI Assist's stream answers a question that is not text with 400 instead of failing, and takes the page context only when it is an object.

2026-10-04 — 0.3.53 — Workbench code review and cleanup.

Fixes:
- A project's editor could save over the MDE tools' own files (the Method, docs, shared views it can read). Saving (`PUT /api/file`) now writes only the project's own files; the tools' files stay readable and answer 403 to a save.
- A replaced annotations document named each screenshot file after the annotation's id as sent, so a crafted id could write outside the screenshots folder; ids are now limited to safe file-name characters.
- Opening a saved page's route (`/pages/<slug>`) served `entity-views.html`, a file that no longer exists, and failed with a 500; the leftover branch is gone. A malformed `%`-escape in an asset path is no longer an error.
- `escapeHtml` turned the number 0 into an empty string.

Cleanup:
- Dead code removed: the view state written to sessionStorage that nothing read back (`persistCurrentView`, threaded through eleven modules; it also called a function that did not exist), `clearStoredCurrentView`, `loadStoredCurrentView`, `clearProjectCookie`, `registerAndResolve`, `showReviewPicker`, two unused annotation helpers, two unused constants, and commented-out code.
- style.css: 219 rules for 145 classes no markup or script uses (the old JSON tree, trace panel, agent panel, project-picker cards, scenario metrics, …), about 1,000 lines.
- Two modules used their own copy of the HTML escaper instead of the shared one.
- "MDEX" in what users see (page titles, headers, the wizard, the picker, the startup log) is now "MDE". The `MDEX_*` environment variables, the `mdex-project` cookie, and `~/.mdex/registry` keep their names so existing settings and registrations still work.
- Comments that told the code's history (ported from the retired Python and React Workbenches, `workbench.old` paths, working-note numbers) now say what the code does.

2026-10-04 — 0.3.52 — Every project request names its project.

The page added its project (`?folder=`) only to `/api/*` requests; the runtime's (`/model`, `/data`, `/use-cases`, `/pages`) and AI Assist's stream went without it, so the server answered them for the project in the cookie, which follows whichever tab opened a project last. With the cookie on another project (the Workbench's own folder, with no entities), Live data came back empty. `projectApiUrl` now names the project on every same-origin request but the picker's, and AI Assist's stream goes through it.

2026-10-04 — 0.3.51 — Live data view: read-only first, Profile by default, a tidier layout.

- **Read-only until you edit.** The entity data view opens read-only; a ✏️ Edit toggle in its head (✓ Done to leave) shows the editing controls: create, edit, delete, the operations, page actions, and the Actions columns. Double-clicking a Grid row edits only in edit mode. The choice is remembered. Profile's record pane now shows Delete and the operations in edit mode, and no longer repeats a back link.
- **Profile is the default view** (a saved page's or the application's own default still wins).
- **Layout.** Buttons size to their content (at most 200px) instead of stretching; the head and the spacing between sections are compact; a record's fields are two columns, label then value, instead of pushed to opposite edges; column headers and field names are readable ("customerId" shows as "Customer", "isPrimary" as "Is primary").
- **Labels.** A record with no naming attribute (a transaction) is labelled by its first two plain values ("Sale · 2026-01-15") instead of "Unknown", in references and in its own header.

2026-10-04 — 0.3.50 — Live data view: Create and Edit are icon buttons.

In the entity data view, "+ Create" and "+ Add" are now a ＋ icon button and "Edit" a ✏️ icon button (the record's header, the split view, and each related record), each with a tooltip and accessible label naming the action.

2026-10-04 — 0.3.49 — Live data: a relationship's cardinality is read from the whole line; one bad seed record no longer stops the model.

- An entity spec's relationship line was read only after its link, so "Has one or more [Contact](contact.md) records (one must be primary)" missed "one or more" and took the note's "one" for "exactly one": Customer got a required `contact` reference, and the seed (rightly without one) failed to load. The cardinality is now read from the whole line but the link, notes in parentheses aside.
- A seed record the model refuses (a required field missing, a bad reference) is now skipped with a warning naming it, instead of failing the whole model with "Internal error" for every entity.

2026-10-04 — 0.3.48 — `mde init` gives a project inside another repository its own; the review form counts modified files first.

- **Its own repository.** Initializing a project in a folder that sits inside another repository (a project under a samples folder that is itself a repository) skipped `git init`, since git reported the folder as "inside a work tree", and the baseline and every later commit went into the enclosing repository. `detectGit` now tells the project's own repository (`insideRepo`, the folder is its root) from an enclosing one (`enclosingRepo`, its path). "Initialize new repository" now initializes the project's own even there, and is the default; using the enclosing repository is still offered, by name, as an explicit choice (CLI and wizard).
- **The review form counts first.** Before a review is created, the form shows how many files are modified between the chosen baseline and target, how many of them are in the chosen scope, and how many pages the review covers (the in-scope files on hover), updated as the scope or commits change (`GET /api/reviews/preview`).

2026-10-04 — 0.3.47 — Review the working tree: uncommitted changes count as modified.

A review compared two commits only, so work not yet committed showed "0 modified". A review's target can now be **Working tree (uncommitted changes)**, the new default: modified pages are the files that differ from the baseline commit, staged or not, plus new files git does not ignore, and a page's diff compares the baseline with the file as it is on disk. The changes are recomputed whenever the review is read (never saved, as the working tree keeps changing), so later work shows up without editing the review.

2026-10-04 — 0.3.46 — AI Assist: no more "connection lost" from the second question on.

Each question carried the earlier conversation in its URL (the stream is an EventSource, GET only), including every past answer's full prompt and activity log. From the second question on, the URL passed Node's 16 KB header limit and the server answered `431` before handling it, which the browser reports as a lost connection. The history sent now holds only each turn's role and text (the last six, each capped at 1,500 characters), and nothing once the CLI session already holds the conversation (the server ignores it then).

2026-10-04 — 0.3.45 — AI Assist shows token use under each answer.

Each answer's line now ends with its token use, as the CLI reports it at the end of the run: input (and how much of it was cached), output, and cost when claude reports one; from the second answer on, the conversation's total so far. claude's final `result` event and codex's `turn.completed` are parsed (`parseUsageLine`) and returned with the answer as `usage`.

2026-10-04 — 0.3.44 — AI Assist's Designer mode is the project's agent, not a guide to editors.

Designer mode's instructions came from the retired MDEX designer: they told the AI to "name the specific page/tab to use (Entity Designer > Rules tab…)", so it answered a modeling request with steps to click through an Entity Designer. Designer mode now reads the project's AGENTS.md and the Method's bootstrap, follows the selected Strategy and the Meta-model, and does the work itself (Specs, seed data, App, Work): it says what it will change, changes it, and says what to look at; it never sends the person to an editor. End-User mode no longer mentions MDEX and still never changes the application.

2026-10-03 — 0.3.43 — AI Assist pops out into its own window; a folder without a view opens its README.

- **Pop out ⧉** in the AI Assist panel opens it in its own browser window, showing only the panel (`?assist=window`, which loads no tree, views, or live reload). The conversation moves with it; it follows what the main Workbench window shows; a command link in a page (Release Current) is sent to it; ✨ focuses it. **Dock**, or closing the window, hands the conversation back to the main window. The windows talk over a BroadcastChannel scoped to the project.
- Clicking a folder in the tree that has no view of its own opens its README.md, when it has one: the Evidence folder now shows its Evidence Package summary.

2026-10-03 — 0.3.42 — App view: the development sign-in accounts.

Below the status, the App view shows the application's development sign-in accounts from the App area's `data/accounts.md` (its first table, with a link to the file), as the runnable-migrate-seed Feature now asks applications with sign-in to keep it.

2026-10-03 — 0.3.41 — App view: a Launch button opens the running application.

Next to Start, **↗ Launch** opens the application in a new browser tab. Its address is the one declared as `"mde": { "url": "..." }` in the package.json holding the `mde:` scripts, else the one the running `mde:start` printed: a dev server's `Local:` line (Vite, Next, CRA) before any other local address, which may be the API's. Without either (not started, nothing declared) the button is disabled and says why.

2026-10-03 — 0.3.40 — Use-case Live view: walk a Markdown use case against live data.

The runtime reads Markdown use case specs (`type: use-case`) as well as executable JSON ones, keyed by title. A Markdown use case's Flow is prose, so it is not run: its Live view shows the goal, actors, preconditions, flow, alternatives, and outcome, and turns each Invoked Entity Operation into a control. Create opens the entity's form, Read its records, Update a chosen record's form; a transition (Approve, End, Close…) runs on a record chosen from those in a state it applies to, as the current user and role. An operation split by target state (Close → closeCompleted, closeCancelled) shows both. Running a Markdown use case as a whole is refused with a message.

2026-10-03 — 0.3.39 — Live data view: a reference link in the Grid opens the linked record.

The Grid view (the default) rendered reference links without binding them, so a click followed the link's `href="#"`; the browser's history event then took the Workbench Home (an application's home page, such as its requirements diagram), leaving the title changed. Links are now bound after every view renders, once each.

2026-10-03 — 0.3.38 — Live data view: labels, working links, an entity picker.

- A reference shows its record's label, not its id, in every view (the Profile list showed ids). An entity read from Markdown takes its label from a naming attribute (name, title, label, code…), else first and last name together, else its first required text attribute; `display` may now list several attributes.
- A link to a related record opens it: clicking a link inside a row no longer also selects the row. A related record in a relationship panel opens when clicked.
- The heading is a picker to switch to another entity (unless a saved page is shown).
- A generated (system) key is never shown.
- Command buttons are at most 200px wide.

2026-10-03 — 0.3.37 — Bypass authorization from the Workbench's user profile.

The current-user popover has a "Bypass authorization (development)" switch, saved with the user. When it is on, the Workbench's requests carry `x-mde-bypass-authorization: 1` and the runtime skips its role checks, so a role the Authorization tables do not name (or no role at all) can still browse and change the data; the user button shows a "bypass" badge. The header is not in the runtime's CORS allow list, so a generated frontend on another origin cannot send it.

2026-10-03 — 0.3.36 — The runtime loads an application's own seed, and reports what fails.

Opening an application's live data failed with "Internal error" for every entity: its `app/data/seed.json` had been written for the application's own backend (a `_note` key, `clients` and `leave_requests` keys, `employeeId` references, lowercase states), and the runtime, reading `_note` as an entity, gave up on the whole model, with nothing in the log.

- **The seed loader accepts the common variations**: keys starting with `_` and non-list values are notes and skipped; a key names its entity in any spelling (`Employee`, `employees`, `leave_requests`); a reference may be written `employeeId` or `employee_id`; an enum or state value matches its declared value whatever its case; a field the entity does not declare is dropped. A key that names no entity (a backend-only table such as `user_accounts`) is skipped with a warning.
- **A reference type may be written `Client ref`**, as well as `Client` or `reference to Client`.
- **An internal error is logged** on the server with its stack; the client still sees "Internal error".

2026-10-03 — 0.3.35 — The runtime's API stays in the Workbench, open to a local frontend.

`mde runtime` (0.3.32) is removed: a second process serving the same application would write its full `data.json` over the Workbench's, and the runtime already runs inside the Workbench. Instead, the Workbench, in execution mode, answers cross-origin requests to the runtime's API (`/model`, `/data/<entity>`, `/api/<entity>` and its operations, `/use-cases/<name>/run`) from local development origins (localhost, 127.0.0.1), including the preflight, so a generated frontend on its own development server calls it directly. `MDE_RUNTIME_ORIGINS` (comma-separated, or `*`) replaces the allowed origins. The Workbench's own API, which edits project files, is never opened to other origins.

2026-10-03 — 0.3.34 — Fixes from running the checks and the runtime on a real application.

- **No warning for a Markdown architecture.** The runtime warned on every start that `specs/architecture/overview.md` "is not JSON, skipping constraints", although a Markdown architecture is the Method's normal form. It is now skipped quietly (it declares no machine-checkable constraints); the warning remains for a `.json` architecture file that does not parse.
- **Authorization for a split operation.** An Authorization row for an operation the runtime splits by target state (Close, run as `closeCompleted` and `closeCancelled`) now applies to each part.
- **The UI check recognizes an entity named in a catalog Source** whatever its spelling (`LeaveRequest`, `Leave Request`, or `leave-request`), so a page showing it covers its Read.

2026-10-03 — 0.3.33 — The runtime reads Markdown entity specs.

The runtime's entity loader reads `specs/requirements/entities/*.md` with `type: entity` into its entity definitions (attributes, references, operations, states, transitions, and the authorization table, as Method 0.3.34 describes), alongside JSON definitions; an entity in both is an error. `mde runtime`, the Workbench's live data views, and use-case runs now work on applications specified the Method's way.

2026-10-03 — 0.3.32 — `mde runtime` serves the runtime on its own port.

`mde runtime [app] [--port <n>] [--host <h>] [--origin <url>]...` runs the MDE runtime for one application on its own port (default 3092, on 127.0.0.1), separate from the Workbench: only the runtime's API (`/model`, `/data/<entity>`, `/api/<entity>` and its operations, `/use-cases/<name>/run`, with the role in `x-role` and `x-actor`), against the application's JSON data, with no Workbench pages or editing routes. It answers cross-origin requests from local development origins (localhost, 127.0.0.1), so a generated frontend on its own development server, such as a prototype's React app, calls it directly; `--origin` names other allowed origins instead (repeatable, or `*`).

2026-10-03 — 0.3.31 — `mde init` no longer suggests a prototype stack.

There is no prototype stack any more (Method 0.3.32): a prototype is shown by the MDE runtime whatever the stack, so `mde init` makes no stack suggestion for the Prototype Strategy, and the stack can be left for later.

2026-10-03 — 0.3.30 — The prototype stack is suggested; the Workbench no longer flickers on refresh; Codex in AI Assist can build on Windows.

- **`mde init`** offers the new prototype stack (the MDE runtime against JSON data) as the suggested stack when the Prototype Strategy is chosen; any other stack can still be picked.
- **No flicker on file changes.** A change to an unrelated file no longer re-renders the open document, its details panel, or its history: when the server returns the same document, the page keeps its nodes, so live blocks (such as the App view's status), embedded panels, selection, and scroll stay as they are. Changed content still renders.
- **Codex in AI Assist** runs with `workspace-write` by default, and with full access on Windows, where the unelevated sandbox rejected build subprocesses and the elevated one needs a setup a server launch cannot do, so requested edits and builds work. `MDEX_CODEX_SANDBOX_MODE` (`read-only`, `workspace-write`, `danger-full-access`) and `MDEX_CODEX_WINDOWS_SANDBOX` restore a stricter boundary; an invalid value stops before Codex starts. (These two fixes shipped in the 0.3.29 build without an entry of their own.)

2026-10-02 — 0.3.29 — `mde update-app` removes Method files MDE no longer ships, when unchanged.

A Method file MDE stopped shipping was always left in place and listed under "needs your attention", even when the application had never changed it, as with the seven Features removed in Method 0.3.27. The application's Method copy is MDE's, so such a file is now removed (with any folder it leaves empty) when it matches the baseline, line endings aside. One the application changed is still kept and reported, with what to do; a file MDE never shipped is the application's own and is left alone. This replaces the special list of compiled folders, which had the rule only for them.

2026-10-02 — 0.3.28 — `mde verify` checks the UI specs against the operations and the tests.

A new UI check, with its own row in the Evidence Package and a report in `evidence/ui/report.md`, ties page specs, the UI catalog, the entities' operations, and the test scenarios together:

- **Pages**: every page has Users linking role specs; every link in Users, Actions, and Navigation leads to an existing spec; every `` `entity.op` `` an action names is an operation in that entity's Operations list.
- **UI catalog**: every row names a page by its id, every page has rows, and no route belongs to two pages.
- **Operation coverage**: every entity operation that is not prohibited is offered by a page action, or listed under "Operations without a page"; a page whose catalog panel shows an entity covers its Read.
- **Tests**: every operation a page offers has a scenario tagged `@entity.op` in the App area's `.feature` files.

Any problem fails `mde verify`. An application without pages passes.

2026-10-02 — 0.3.27 — `mde init` creates no notes, reviews, or logs folders in Work.

A new application no longer gets empty `work/current/notes/`, `reviews/`, and `logs/` folders, which invited agents to keep scratch files there. Current Work's Location lists what `work/` holds: the user's reviews and annotations are in `work/reviews/` and `work/notes/`, written by the Workbench when used, and logs are evidence.

2026-10-02 — 0.3.26 — `mde verify` checks entities, Storage Views, and the database against each other.

A new Schema check, with its own row in the Evidence Package and a report in `evidence/schema/report.md`, catches drift between an entity's business attributes, its Storage View, and the real database, as in `hire_date` against `start_date`, a missing `employment_type`, or `project_role` against `role_on_project`:

- **Spec** (needs no database): every attribute has exactly one Storage View column, and every column names a real attribute or says what it is (key, foreign key, audit, version). A foreign key column marked `foreign key: client` stores the `client` attribute. An entity with no Storage View, or one without the `Attribute` column, is reported.
- **Database**: when the application's settings (`DATABASE_URL`, or `DB_HOST` and `DB_NAME` with the other `DB_*` values, from the environment or the App area's `.env`) reach a PostgreSQL database, each Storage View table must exist with exactly its declared columns. When no database is configured or reachable, the report says the database was not checked and the spec part still runs.

Any problem fails `mde verify`. An application without entities passes.

2026-10-02 — 0.3.25 — Compiled Targets stay in step with their Features.

The Method contract test compiles a copy of the Method with `method/scripts/compile-targets.mjs` and requires every file under `method/targets/` to match the committed one, so a Target edited by hand, or a Feature changed without recompiling, fails. It also checks that every Feature names only existing Targets and contributes an *Impact on* section or Checks to each. `mde update-app` treats the compiled view folders (`targets/verification/`, `targets/audit/`) as compiled: a view MDE no longer ships is removed when the application never changed it, and kept and reported when it did.

2026-10-02 — 0.3.24 — Targets and Features are checked against each other.

A new contract test checks that every Feature's `impacts` names existing Targets, with an *Impact on* section for each, and that every Target's Features section lists exactly the Features that impact it, with links that resolve. `mde verify`, its missing-script hint, and the App view now point to the `app-runtime-scripts` Feature for the `mde:` script roles.

2026-10-02 — 0.3.23 — `mde update-app` keeps Features.

`features/` is no longer a retired folder: Features are the source the Targets are compiled from, and they sync to applications like any other Method folder. Only `targets/verification/` is still retired.

2026-10-02 — 0.3.22 — The App view builds, tests, and starts the application.

Selecting the App area in the navigation opens an App view, as Work does. It shows the application's state and has three buttons, which run its own `mde:build`, `mde:test`, and `mde:start` scripts, found where `mde verify` finds them (the project root's `package.json`, then the App area's).

- **Build, Test, Start/Stop.** Each run's status (running, passed, failed, stopped), time, and full output are kept for the Workbench session; the output streams in while a run is in progress. Build and Test never run at the same time. Start keeps the application running until Stop, and stopping or closing the Workbench ends its whole process tree.
- **Last verified.** Beside each action, the Build and Tests results of the last `mde verify`, with its verdict, commit, and time, and a link to the Evidence Package. A button run is not evidence and writes nothing to the project.
- **Missing scripts.** A button for a script the project does not declare is disabled, and a project with no `mde:` scripts is told how to declare them.

The built-in views follow `mde.json`, so a project whose App or Work area lives in another folder gets them too.

2026-10-02 — 0.3.21 — Choose Prototype, Guided, or Controlled.

`mde init --strategy` and the setup wizard list the Strategy files in `method/strategy/` (`prototype`, `guided`, `controlled`), with the title, description, and order from their frontmatter, instead of Guided's rigor levels. `--strategy soft` and `--strategy strong` still work, as `guided` and `controlled`. A new application's `work/current/README.md` links the chosen Strategy file. `mde update-app` rewrites an older link to that file: `strategy/README.md` with rigor soft (or the older `defaults/strategies/soft.md`) becomes `strategy/guided.md`, strong becomes `strategy/controlled.md`, and "no Strategy selected yet" lists the three.

2026-10-02 — 0.3.20 — `mde update-app` keeps only its latest report.

Each run used to add a report and a full set of MDE's versions of files to merge under `work/current/method-update/`, so an application updated often accumulated many (13 sets, 850 KB, in one case). Each run already saves MDE's version of every file still needing a merge, so the earlier sets are superseded: an update now replaces the folder's contents with its own report, and the commit records the removal (Git keeps the history).

2026-10-02 — 0.3.19 — Select Prototyping independently of Guided rigor.

The CLI offers a Prototype Strategy and recommends it for a Prototype Goal. New prototype applications reference that Strategy, omit the initial Evidence Package, and do not populate Targets in scope from the stack. Guided initialization retains its existing soft/strong options.

2026-10-02 — 0.3.18 — `mde update-app` restores deleted files MDE has changed since.

A Method file the application deleted stays deleted only while MDE ships the same content that was deleted. When MDE has changed it since, the new version is restored and listed ("deleted here but changed by MDE since"), with a Restored section in the report. This matters for Targets: applications that had deleted the old Target files while Targets were not synced were left with none after the Targets were rewritten. Moves recognized by type id are now limited to Meta-model type definitions, so a Target such as `targets/app/integration.md` is no longer mistaken for a moved `metamodel/integration.md`.

2026-10-02 — 0.3.17 — `mde update-app` syncs Targets and retires Features.

`mde update-app` syncs `method/targets/` again; nothing is excluded any more. Folders the Method retired as a whole (`features/`, `targets/verification/`) are cleaned up in an application: files it never changed are removed, along with emptied folders, and changed ones (or ones with no baseline to tell) are kept and reported. The CLI lists the removed files per folder. `mde verify` points to the server Target for the runtime script roles.

2026-10-02 — 0.3.16 — The Method contract test enforces "shape only".

The Method contract test checks the Meta-model's rule 6: no type definition has a Guidance, Rules, Checks, Maintain, or similar judgment section; those belong to the Target that governs the concept.

2026-10-02 — 0.3.15 — Architectures and stacks come from `method/architecture/` and `method/stacks/`.

`mde init` and the setup wizard list the architectures from `method/architecture/` (the files whose frontmatter has a `name`) and the stacks from `method/stacks/`. A new application's `specs/architecture/overview.md` records the selected architecture and stack and lists the stack's Targets in scope. `mde update-app` recognizes whole folders the Method moved (`defaults/architecture/` to `architecture/`, `defaults/stacks/` to `stacks/`) by path, so their files are moved in the application rather than reported as removed and added, whatever their type or name.

2026-10-02 — 0.3.14 — The Strategy choice is its rigor.

`mde init --strategy` and the setup wizard offer the one Strategy's rigor levels (`soft`, `strong`), read from `method/strategy/README.md`. A new application's `work/current/README.md` links `method/strategy/README.md` and records the rigor. `mde update-app` rewrites an older link to `defaults/strategies/<rigor>.md` the same way, keeping the rigor.

2026-10-02 — 0.3.13 — The Workbench no longer freezes when many files change.

When a build, an install, or a checkout changed many files, the server sent the browser two messages per file, and the browser started a full tree and page reload for each, all running at once. Now the server sends one message per burst (300 ms after it goes quiet, or every 2 seconds during a long one), with every changed path, and ignores the folders the tree skips (`node_modules`, configured `exclude` names, git-ignored folders). The browser runs one refresh at a time, with a single follow-up if more changes arrived meanwhile. When Windows' file watcher overflows and reports a change without a file name, the Workbench now still refreshes instead of missing the change.

2026-10-02 — 0.3.12 — The guides are found in the App area.

`mde verify` reports the guides in the App area's `docs/` folder (`app/docs/`), and `mde update-app` moves guides from `evidence/docs/` there.

2026-10-02 — 0.3.11 — `mde verify` writes one evidence page.

`mde verify` writes `evidence/README.md` as the page a reviewer reads: a verdict (passed; partial when every check passes but a blocking finding is open; or failed), one provenance line (commit, whether there were uncommitted changes, time), a status table for build, tests, diagrams, test coverage, code coverage (with the total line coverage read from the coverage tool's summary), the architecture review, and the guides in `docs/`, each linking to its details, and the open findings read from the summary table in `work/current/findings.md`, blocking first. The test report for the run no longer carries its own provenance.

`mde init` creates `work/current/findings.md`. `mde update-app` creates it for older applications, and moves `evidence/findings.md` there and the guides in `evidence/docs/` to `docs/`, rewriting their relative links, when the new place is free.

2026-10-02 — 0.3.10 — The document header stays in view.

The header above a document (its concept type and title, breadcrumb, and the Annotate, Edit, and contents buttons) stays at the top of the center pane while the document scrolls underneath it.

2026-10-02 — 0.3.9 — The navigation tree starts collapsed.

The Workbench opens with every folder collapsed, except folders the user expanded earlier in that project, which reopen as they were left. It now remembers expanded folders per project instead of collapsed ones, so folders it has not seen before (another project's, or newly added ones) no longer open expanded. The currently selected file's folders still open so it stays visible.

2026-10-02 — 0.3.8 — Markdown quotes and inline HTML display correctly.

The Workbench renders `> quoted` lines as a block quote, and an HTML block in a Markdown document (a README's centered logo, `<details>`, `<br>`) as HTML instead of showing the tags as text. HTML passes through an allow-list of tags and attributes and is rebuilt from it, so event handlers, styles, scripts, frames, and `javascript:` URLs never survive; a tag outside the list is shown as text, so a line like `<entity-name> is …` stays readable.

2026-10-02 — 0.3.7 — Codex in AI Assist can change the application.

AI Assist starts Codex with its `workspace-write` sandbox instead of `read-only`, so it can edit files and run commands inside the application folder, as Claude already could. A conversation keeps the sandbox it started with; start a new one to get the change.

2026-10-01 — 0.3.6 — The Workbench shows HTML pages rendered, not as source.

Opening an `.html` file in the project (a prototype, a coverage report, the Meta-model view) shows the page itself in a frame, with a link to open it in its own tab. Its relative links — stylesheets, scripts, images, other pages beside it — load from the same folder. The page runs sandboxed: its scripts work, but never with the Workbench's origin, so it cannot read the Workbench, its API, or its cookies. Only web file types are served this way, never dot-files such as `.env`, and never anything outside the project. HTML outside the project folder still shows as source.

2026-10-01 — 0.3.5 — The Workbench no longer hangs on applications with installed dependencies.

The navigation tree and search walked every folder under a navigation path, including `node_modules` and build output: with the App area in the navigation, a single tree request read tens of thousands of files and every request waited seconds. They now skip folders the project's git ignores, plus the folder names listed under `exclude` in `workbench.json`. The Workbench's own `workbench.json` excludes `node_modules`; a project adds its own names in its root `workbench.json`.

2026-10-01 — 0.3.4 — `mde verify` says where its output goes.

After a run, `mde verify` lists what it wrote in the Evidence area: the Evidence Package (`evidence/README.md`), the Test Report (`evidence/tests/mde-test.md`), and the logs (`evidence/tests/logs/`). `mde --help` now describes the `evidence/` output instead of the old `work/current/verification/`.

2026-10-01 — 0.3.3 — `workbench.json` lives at the project root.

The Workbench reads its settings from `workbench.json` beside `mde.json`, since they configure the Workbench for the whole project, not the App area. Paths inside it were already relative to the project root and do not change. An older `app/workbench.json` is still read, with a warning, when there is none at the root; `mde update-app` moves it to the root and never overwrites one already there.

2026-10-01 — 0.3.2 — Evidence goes to `evidence/`.

`mde init` declares the Evidence area in `mde.json` and creates its entry page, `evidence/README.md`; `mde update-app` adds both to existing applications. `mde verify` now writes into `evidence/`: the Test Report (`tests/mde-test.md`, logs in `tests/logs/`) and the Evidence Package (`README.md`), whose status lines show each kind of evidence as present, stale (describing another commit), or missing. Results no longer go to `work/current/verification/`. The Workbench shows an Evidence section.

2026-10-01 — 0.3.1 — The changelog ships with the package, and `update-app` points to the Method's.

`CHANGELOG.md` is included in the published package. After an update, `mde update-app` prints a prompt that tells your AI to read `method/CHANGELOG.md` for what changed before analyzing the impact on the application.

2026-10-01 — 0.3.0 — Applications can be updated, verified, and reviewed; the Workbench gets a new header and shows images and diagrams.

**`mde update-app`.** Brings an application up to the installed Method without overwriting what the application changed. A per-file baseline (`method/.mde-method.json`) tells "MDE changed this" from "the application changed this"; files the application changed are kept and listed in a report with upstream's version beside them. It recognizes files the Method moved, creates missing layout files, migrates `work/current.md`, and commits only what it touched. `--dry-run` writes nothing. `method/features/` and `method/targets/` are not synced for now.

**`mde verify`.** Runs the application's own `mde:build` and `mde:test` scripts, keeps UTF-8 logs and a summary in `work/current/verification/`, and fails when a rendered diagram is out of date.

**`mde render-diagrams`.** Renders every Graphviz `.dot` diagram to `.svg`, with native Graphviz when installed and a bundled WASM build otherwise. `--check` only reports missing or stale SVGs.

**`mde --version`** states both versions: the tools and the Method.

**`mde init`.** No longer writes `app/workbench.json`; the Workbench derives its defaults from `mde.json`. New applications get `work/current/README.md`, `status.md`, `questions.md`, and a `specs/README.md` declaring the Meta-model, plus the Method baseline. `mde.json` records the tools version that created the application.

**Workbench.** A new header with the app icon, a folder switcher (registered projects, open folder, new folder), the review picker beside search, and a user avatar. Images display in the document viewer, and Markdown pages show embedded images (such as rendered diagrams). A Docs section appears when the project has `docs/`. The Work view shows `work/current/status.md` and a Release Current button that sends `/release` to the AI. The annotation editor closes when you move to another page. Type badges link to the definition in the Meta-model's area folders.

**Fixes.** The build replaces its packaged `method/` and `docs/` snapshot instead of copying over it, so moved or deleted files no longer ship. The runtime tests use an in-repo fixture, so `npm test` passes on a fresh clone. The `markdown-dsl` default path is corrected.
