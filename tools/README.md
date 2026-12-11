# MDE CLI and Workbench

MDE provides a reusable engineering Method and a Workbench for inspecting application knowledge and current Work.

## Target user installation (planned)

The agreed product installation model is a single workstation-level MDE installation:

```bash
npm install -g @omnibuilder/mde
mde --version
```

A user then creates any number of applications with the central installation:

```bash
mde init /path/to/my-app
mde workbench /path/to/my-app
```

The published package will contain compiled MDE code plus the canonical Method. `mde init`
will copy the complete Method into the application so its meta-model, strategies, workflow,
rules, and defaults are visible, version-controlled, and editable by that application. Existing
applications will not install their own copy of the MDE engine.

This target is not yet fully implemented. See [Installation model](../docs/installation.md) for
the distribution contract and implementation requirements. Until then, use the development
installation below.

## Current development install (git clone)

For development, clone the repository, build, and register the `mde` command globally from
the local folder. The global command then points at this checkout, so pulling updates and
rebuilding is enough for later development updates.

Requires Node.js 24 or newer. Check `node --version` first. For Ubuntu, including installing
nvm and upgrading from Node 18, follow [Node setup](../docs/installation.md#ubuntu-install-node-24).
With nvm, run npm without `sudo`.

```bash
git clone https://github.com/omnibuilder/mde.git
cd mde/tools
npm install                   # prepare automatically runs the build
npm install -g .              # install this checkout, not a registry package
mde --version
mde init /path/to/my-app
mde workbench /path/to/my-app
```

For an existing checkout, run the install commands from its `tools/` directory. Keep the
`.` in `npm install -g .`; `npm install -g mde` selects a different registry package. See
[installation troubleshooting](../docs/installation.md#if-the-command-still-reports-an-old-version)
if the command still reports an older version.

For source development without the global install, use
`node bin/mde.mjs ...` or `npm run dev -- /path/to/my-app` directly from `mde/tools`.

The commands are `mde init`, `mde update-app` (bring an existing application up to the installed
MDE without overwriting its own Method changes; see [Installation model](../docs/installation.md))
and `mde workbench`.

Start directly from source while developing:

```bash
npm run dev -- /absolute/path/to/project --port 3091 --host 127.0.0.1 --mode knowledge
```

| Option | Default | Meaning |
| --- | --- | --- |
| project folder | current directory | Project to open; empty folders show setup |
| `--port` | `MDE_WORKBENCH_PORT` (from the project's `.env` or the environment) or `3091` | HTTP listening port |
| `--host` | `MDE_WORKBENCH_HOST` or `0.0.0.0` | Network interface to bind |
| `--mode` | `MDE_WORKBENCH_MODE` or `execution` | `knowledge` disables runtime; `execution` permits lazy runtime loading |

Flags accept `--port 3091` or `--port=3091`. Explicit flags override environment
variables; the project's `.env` supplies values not already in the environment.
The CLI calls `startWorkbench()` directly in the same process. There is no launcher
subprocess or forwarding script. Source development uses TypeScript directly on Node 24;
the installed command uses the compiled entry point.

Both modes start with knowledge services only: documents, concepts, navigation, editing,
Git, and AI assistance. Execution mode loads the runtime plugin on the first execution
request (for example, opening entity data or roles). That plugin owns entities, use cases,
architecture and validation, roles, notes, diagrams, layouts, entity views, feature catalogs,
and persistence. `GET /api/runtime` reports its state without initializing it.

Each project owns its watchers, active requests, and optional runtime. Asynchronous disposal
waits for initialization and closes those resources on shutdown or bundle reload. File edits
send the version returned by `GET /api/file`; missing versions return 428 and stale versions
return 409, preserving the editor contents. Writes use a temporary file and atomic rename.
An external writer can still race the final version check and rename.

Run `npm run typecheck` for TypeScript contracts, `npm run build` for checked compilation,
`node --test src/workbench/test/*.test.js` for server tests, and `npm run test:browser`
for browser tests. Type checking currently covers Workbench and its runtime dependencies;
strict mode and some legacy extension types remain incremental work.

## Initiative layout

Initialization creates a root `mde.json` locator for Specs, App, Work, Evidence, and Method. It also creates
`bootstrap.md`, `AGENTS.md`, initial requirements, a Work Goal, and a reference to the selected
Method-owned Strategy in `work/current/README.md`, and a `specs/README.md` declaring the application's
Meta-model (`model: ../method/metamodel`).

Initialization copies the complete canonical `method/` from the central MDE installation into the
application. After that copy, the local Method belongs to the application and is the Method MDE
follows for that repository (see [Installation model](../docs/installation.md)).

Initialization writes no Workbench settings file: the Workbench derives its defaults (navigation,
spec folders, built-in views) from `mde.json`. An application may add `app/workbench.json` to
override them; its paths resolve relative to the initiative root. Architecture and stack selections
are recorded in Specs.

## Package layout

```text
mde/
  method/
  docs/
  tools/
    package.json
    package-lock.json
    bin/mde.mjs
    src/
      cli/
      workbench/
      runtime/
        api.ts
        meta-model.ts
        repository.ts
        src/
        test/
      paths.mjs
    scripts/build.mjs
    dist/          (generated, git-ignored)
      cli/
      workbench/
      runtime/
    method/        (generated, git-ignored — a build-time copy of mde/method, ships alongside dist/)
    docs/           (generated, git-ignored — a build-time copy of mde/docs)
```

The build strips TypeScript types and copies static assets. It also copies Method and Docs to
`mde/tools/method` and `mde/tools/docs` (siblings of `bin/`/`dist/`, not nested inside `dist/`) —
this only matters for a *packaged* install (below); running from a git clone, `mde/method` and
`mde/docs` are already real, visible siblings one level up, and that's what the CLI actually
reads from (see `src/paths.mjs`'s `knowledgeRoot`). The MDE runtime is its own package,
`@omnibuilder/runtime` (`packages/runtime` in the `mdex` monorepo, a sibling of `mde` in the
workspace), a dependency of these tools (`file:../../mdex/packages/runtime` while local). The tools import it only by its package name and its
boundaries (`@omnibuilder/runtime/meta`, `/engine`, `/store`, `/api`, `/server`, `/json-schema`,
`/model-types`), which are compiled: after changing the runtime, run `npm run build` in `mdex`
(or `npm run watch` in `mdex/packages/runtime` while working on it).

## Current packaged-install test (alternative)

`npm pack`/`npm install <tarball>` also works for testing today's package contents before the
planned global distribution is published. The current package metadata still uses the obsolete
`@mdex/mde` name and must be changed as part of release packaging. This is NOT the target user
installation path:
it installs into `node_modules/@mdex/mde/`, and `method/`/`docs/` land there too (inside
`node_modules`), not in your own project folder.

```bash
npm pack
npm install ./mdex-mde-0.2.0.tgz
npx mde init /path/to/my-app
npx mde workbench /path/to/my-app
```

It includes built code (CLI, Workbench, and runtime), Method, and Docs; `pg` is its runtime
dependency.

Run `npm test` for server tests and `npm run test:browser` for Playwright tests.

## Workbench Codex execution

On Windows, AI Assist runs Codex with `sandbox_mode="danger-full-access"` and
`approval_policy="never"` for both new and resumed conversations. This permits build
subprocesses such as cmd.exe and esbuild that the unelevated sandbox can block with EPERM.
Codex has the Workbench user's filesystem and process access, beyond the project directory;
use this setting only for trusted local development. Other platforms default to workspace-write.

Set `MDEX_CODEX_SANDBOX_MODE` to `workspace-write` or `read-only` before starting Workbench
to restrict access. In those modes, `MDEX_CODEX_WINDOWS_SANDBOX` accepts `unelevated`
(default), `elevated`, or `config` (use the Codex configuration). Restart Workbench after
changing these environment variables. Application access `none` still disables AI Assist;
`app only` is prompt guidance and does not create an OS sandbox in full-access mode.
