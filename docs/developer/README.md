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
@ai-mde/mde
```

The package exposes:

```text
mde
```

through the `bin` entry in `tools/package.json`.

The `@ai-mde` npm scope must exist and the publisher must have permission to publish public packages in that scope before the first release.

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
npm install -g ./ai-mde-mde-<version>.tgz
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
- the application does not depend on `@ai-mde/mde` in its own package dependencies.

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

Log in to the npm account that has publish rights to the `@ai-mde` scope:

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
npm view @ai-mde/mde version
npm view @ai-mde/mde dist-tags
```

Then test the registry artifact rather than the local checkout:

```bash
npm uninstall -g @ai-mde/mde
npm install -g @ai-mde/mde@latest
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
npm install -g @ai-mde/mde@next
```

## Publishing safety rules

Do not publish when:

- the working tree contains unreviewed release changes;
- tests are failing;
- the package version already exists;
- `npm pack --dry-run` contains unexpected files;
- initialization does not create an application-owned Method;
- package identity still contains obsolete MDEX naming;
- the npm publisher does not control the `@ai-mde` scope.

## After publishing

Once the npm installation has been verified on a clean workstation, update the root project README so the primary user instructions become:

```bash
npm install -g @ai-mde/mde
mde init my-app
```

Keep clone/build/link instructions only in developer documentation.
