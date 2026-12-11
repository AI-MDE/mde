# MDE Developer Guide

This guide is for contributors who build, test, package, and publish the MDE product. End users should follow the normal installation documentation instead.

## Repository areas

```text
mde/
├── docs/           product documentation
├── method/         canonical Method shipped with MDE
└── tools/          publishable npm package
    ├── bin/
    ├── src/
    ├── scripts/
    ├── package.json
    └── dist/       generated build output
```

The npm package is built and published from `tools/`.

## Local development

Requires Node.js 24 or newer.

```bash
git clone https://github.com/AI-MDE/mde.git
cd mde/tools
npm install
npm test
npm run build
```

For browser tests:

```bash
npm run test:browser
```

For a local command linked to the checkout:

```bash
npm link
mde --version
```

### Working on the Workbench

Run the Workbench from the checkout under `node --watch`, so it restarts when its sources change:

```bash
node --watch bin/mde.mjs workbench path/to/app
```

`npm run build` replaces `dist/` and the packaged `method/` and `docs/`; a Workbench running from them can stop while that happens, so start it again after a build. Its port is `--port`, else `MDE_WORKBENCH_PORT` (from the project's `.env` or the environment), else 3091.

### Other test commands

| Command | Does |
|---|---|
| `npm test` | the Node tests (CLI, Workbench server, runtime) |
| `npm run test:browser` | the Playwright tests of the Workbench in a browser (several minutes) |
| `npm run test:coverage` | both, with merged browser and Node coverage, written to `coverage-report/` |
| `npm run test:method [scenario]` | the Method acceptance test: a real AI agent (the `claude` CLI) works a fresh project through the scenarios in `acceptance/scenarios/`, and the result is scored into `acceptance-report/`. It costs real model usage and takes minutes per scenario; it is not part of `npm test`. `MDE_ACCEPTANCE_MODEL` chooses the model |

Tests use their own project registry (`MDEX_REGISTRY_DIR`), never `~/.mdex/registry`.

After changing a Feature in `method/features/`, recompile the Targets: `node ../method/scripts/compile-targets.mjs`. A test checks that the compiled Targets match the Features.

## Package identity

The public package is:

```text
@omnibuilder/mde
```

The package exposes:

```text
mde
```

through the `bin` entry in `tools/package.json`.

The `@omnibuilder` npm scope must exist and the publisher must have permission to publish public packages in that scope before the first release.

## The framework packages come first

A new application depends on the framework packages from the mdex repository: `@omnibuilder/auth`,
`@omnibuilder/help`, `@omnibuilder/runtime` and `@omnibuilder/pages` (the starter names them by version when the CLI
runs from npm). The CLI depends on `@omnibuilder/runtime` and `@omnibuilder/pages` too. So each release publishes, in
this order, every framework package whose version is not on npm yet, then the CLI:

```bash
# in mdex, each package's own folder; its prepack builds dist/ and points exports and bin at it, its postpack back
cd packages/auth    && npm publish --access public
cd ../help          && npm publish --access public
cd ../runtime       && npm publish --access public
cd ../pages         && npm publish --access public
# then the CLI, from mde/tools (below)
```

`npm run publish:all` in `tools/` does all of it (`scripts/publish-all.mjs`): it skips a version already on npm,
sets aside files git doesn't track under a package's `src/` while packing, and stops at the first failure.
`npm run publish:all -- --dry-run` shows what each would publish.

While developing, the CLI names its framework packages by path (`file:../../mdex/packages/runtime`). Publish it with
`npm run publish:all`, never a bare `npm publish`. The script publishes it from a staging copy: it packs runtime and
pages (built, as npm installs them), installs them into the unpacked CLI, names them by version and **bundles them**
(`bundleDependencies`, with what they depend on: auth, help, pg). So `npx @omnibuilder/mde` fetches nothing else and
works even while a framework release is still staged; `tools/package.json` is never changed. An application still gets
runtime and pages from npm, so they are published too, first.

Users then start an application with no installation at all:

```bash
npx @omnibuilder/mde init my-app
```

## What the published package contains

The build and package must include:

- compiled CLI;
- Workbench;
- runtime support;
- canonical `method/`;
- product `docs/`;
- executable `bin/mde.mjs`;
- runtime npm dependencies.

The source repository remains the development source of truth. Users should receive already-built product code.

## Pre-publish checklist

From `tools/`:

```bash
npm install
npm test
npm run test:browser
npm run build
npm pack --dry-run
```

Review the `npm pack --dry-run` output carefully. Confirm that the package contains `bin/`, `dist/`, `method/`, and `docs/`, and does not contain credentials, local output, test reports, or unrelated repository material.

Then test the actual tarball:

```bash
npm pack
```

Install that tarball globally on a clean test environment:

```bash
npm install -g ./omnibuilder-mde-<version>.tgz
mde --version
```

Create a disposable application:

```bash
mde init mde-publish-test
cd mde-publish-test
mde workbench
```

Verify that:

- `method/` exists in the new application;
- `mde.json` points to `./method`;
- the selected Strategy points into the local Method;
- Workbench opens correctly;
- the application does not depend on `@omnibuilder/mde` in its own package dependencies.

## Versioning

A version already published to npm cannot be reused. Increment `tools/package.json` before each publication.

For example:

```bash
cd tools
npm version patch
```

Use `minor` or `major` when appropriate:

```bash
npm version minor
npm version major
```

Review the generated Git commit/tag before pushing it.

## Authentication

Log in to the npm account that has publish rights to the `@omnibuilder` scope:

```bash
npm login
npm whoami
```

npm publishing should use an account and organization configuration that satisfies npm's current publishing authentication requirements.

For automated releases, prefer npm trusted publishing from GitHub Actions rather than storing a long-lived npm token in repository secrets.

## Publish

For a verified release from `tools/`:

```bash
npm publish --access public
```

`tools/package.json` also sets public npm publishing through `publishConfig`, but keeping `--access public` in the documented release command makes the intended visibility explicit.

After publishing, verify:

```bash
npm view @omnibuilder/mde version
npm view @omnibuilder/mde dist-tags
```

Then test the registry artifact rather than the local checkout:

```bash
npm uninstall -g @omnibuilder/mde
npm install -g @omnibuilder/mde@latest
mde --version
```

Run `mde init` once more from that registry installation.

## Release tags

Normal stable releases publish to the npm `latest` tag.

Pre-release builds should not replace `latest`. Use a pre-release version and a separate tag, for example:

```bash
npm version prerelease --preid=next
npm publish --access public --tag next
```

Users can then explicitly test:

```bash
npm install -g @omnibuilder/mde@next
```

## Publishing safety rules

Do not publish when:

- the working tree contains unreviewed release changes;
- tests are failing;
- the package version already exists;
- `npm pack --dry-run` contains unexpected files;
- initialization does not create an application-owned Method;
- package identity still contains obsolete MDEX naming;
- the npm publisher does not control the `@omnibuilder` scope.

## After publishing

Once the npm installation has been verified on a clean workstation, update the root project README so the primary user instructions become:

```bash
npm install -g @omnibuilder/mde
mde init my-app
```

Keep clone/build/link instructions only in developer documentation.
