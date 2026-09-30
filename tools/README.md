# MDE CLI and Workbench

MDE provides a reusable engineering Method and a Workbench for inspecting application knowledge and current Work.

## Target user installation

MDE is intended to be installed once per workstation:

```bash
npm install -g @ai-mde/mde
mde --version
```

A user then creates and operates multiple applications with that central installation. Each
application receives its own full editable copy of the canonical Method during `mde init`.

See [Installation](../docs/installation.md) for the product model and
[Developer guide](../docs/developer/README.md) for npm publishing.

Until the package is published and verified, use the source-development path below.

## Source-development install

Clone the repository, build, and register the `mde` command globally from the local checkout.

```bash
git clone <repository-url> mde
cd mde/tools
npm install
npm run build
cd ..
npm install -g ./tools
mde init /path/to/my-app
mde workbench /path/to/my-app
```

Requires Node.js 24 or newer. For source development without the global install, use
`node bin/mde.mjs ...` or `npm run dev -- /path/to/my-app` directly from `mde/tools`.

The commands are `mde init` and `mde workbench`.

## Initiative layout

Initialization creates a root `mde.json` locator for Specs, App, Work, and Method. It also creates `bootstrap.md`, `AGENTS.md`, initial requirements, a Work Goal, and a reference to the selected Method-owned Strategy in `work/current.md`.

Workbench settings live in `app/workbench.json`; their paths resolve relative to the initiative root. Architecture and stack selections are recorded in Specs. Initialization copies the complete canonical Method into the application, and the generated `mde.json` points to that local `./method`.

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
reads from (see `src/paths.mjs`'s `knowledgeRoot`). This package is self-contained: runtime
source lives at `src/runtime/`, not in a separate checkout, so a fresh clone of just `mde/tools`
is enough to build and test. `src/runtime/`'s own top-level files (`api.ts`, `meta-model.ts`,
`repository.ts`) are its only import boundary — nothing outside `src/runtime/` imports a
`src/runtime/src/*` path directly, so runtime's internal layout can still change without every
call site needing to know it.

## Package test before publication

`npm pack`/`npm install <tarball>` also works, if `mde` needs to be installed as an ordinary npm
package rather than via git clone + `npm link` — e.g. testing what a real `npm install
<git-repo>` install would produce. This is a release-test path, not the normal source-development path. A global tarball install places the MDE product in npm's global package location; `mde init` then copies the packaged canonical Method into the application.

```bash
npm pack
npm install -g ./ai-mde-mde-0.2.0.tgz
mde init /path/to/my-app
mde workbench /path/to/my-app
```

It includes built code (CLI, Workbench, and runtime), Method, and Docs; `pg` is its runtime
dependency.

Run `npm test` for server tests and `npm run test:browser` for Playwright tests.
