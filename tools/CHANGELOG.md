# MDE Tools Changelog

Changes to the `mde` CLI and the Workbench, newest first. The version is in `package.json`; the Method has its own version and changelog in `method/`.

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
