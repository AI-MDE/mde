# MDE Tools Changelog

Changes to the `mde` CLI and the Workbench, newest first. The version is in `package.json`; the Method has its own version and changelog in `method/`.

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
