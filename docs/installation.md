# Installation

> **Branch status:** This document describes the installation model being implemented on the `meta-model` branch. Do not replace the public root README installation instructions until the package has been published and verified from npm.

## User model

MDE is installed **once per workstation** and used to create and operate any number of application repositories.

Target installation:

```bash
npm install -g @ai-mde/mde
mde --version
```

Create an application:

```bash
mde init insurance-app
cd insurance-app
mde workbench
```

Users should not need to clone the MDE repository, build TypeScript, use `npm link`, or install MDE inside each application.

## Workstation ownership

The central installation owns the executable product and the canonical Method used as the starting point for new applications:

```text
MDE installation
├── bin/
├── dist/
├── method/        canonical Method
├── docs/
└── package.json
```

Applications do not contain another copy of the MDE engine. They do contain their own complete copy of the Method:

```text
insurance-app/
├── method/        application-owned Method
├── specs/
├── verification/
├── work/
├── app/
└── mde.json
```

## Why Method is copied

The Method is application knowledge, not hidden implementation machinery.

In particular, the application must be able to inspect, version, and change its own:

- meta-model;
- concept definitions and relationships;
- strategies and gates;
- workflow guidance;
- rules and defaults;
- Method templates and extensions.

Therefore `mde init` copies the complete canonical `method/` tree from the installed MDE distribution into the new application.

After initialization, the application copy is independent. The installed MDE package must never silently overwrite it.

## Initialization contract

`mde init <application>` must:

1. create the application workspace;
2. copy the full canonical `method/` into `<application>/method/`;
3. point `mde.json.method` to `./method`;
4. make selected Strategy references point to the local Method copy;
5. create Specs, Work, App, and other initial application artifacts;
6. record the MDE version and Method base version used to initialize the application;
7. optionally initialize Git and commit the baseline when requested.

Example locator:

```json
{
  "type": "mde",
  "specs": "./specs",
  "app": "./app",
  "work": "./work",
  "method": "./method",
  "mde": {
    "createdWith": "0.2.0",
    "methodBasedOn": "0.2.0"
  }
}
```

## Central Method versus application Method

```text
installed @ai-mde/mde
└── method/
      │
      │ copied by mde init
      ▼
application/
└── method/
```

The central Method is the current standard shipped with that MDE release.

The local Method is the Method actually governing that application.

A later MDE upgrade can bring a newer canonical Method, but it must not replace the application copy automatically. A future Method migration workflow may compare and explicitly merge changes.

## Updating an application safely

Updating the workstation MDE product and updating an existing application are separate operations.

`mde update` (or reinstalling the npm package) updates the central MDE installation only.

`mde update-app` is the application migration command. It must preserve the earlier safety behavior: **check the application for local changes before changing application-owned files**.

The command should:

1. verify that the target is an initialized MDE application;
2. inspect Git status and detect uncommitted or otherwise local changes;
3. refuse to modify the application when local changes are present, unless the user explicitly chooses an approved override workflow;
4. compare the application's recorded MDE/Method base version with the installed MDE version;
5. determine which application scaffolding or Method changes are available;
6. present the changes before applying them;
7. never silently overwrite locally modified Method or specification files;
8. record the new base/version metadata only after a successful update.

A clean working tree is the normal prerequisite:

```text
mde update-app

Checking application...
  Git working tree: clean
  Application MDE base: 0.2.0
  Installed MDE:       0.3.0

Changes available:
  application scaffold
  Method updates

Review before applying...
```

If local changes are detected:

```text
mde update-app

Update stopped: local changes detected.

Commit, stash, or otherwise resolve the local changes before updating.
```

The purpose is not merely Git cleanliness. The check protects application-owned knowledge—especially the local `method/` and customized Meta-model—from being confused with upstream MDE changes.

## Updating MDE

Once published, update the workstation product with:

```bash
npm install -g @ai-mde/mde@latest
```

Updating MDE changes the central executable product and canonical Method only. Existing application Methods remain unchanged.

## Current source-development path

Until npm publication is complete, contributors can still run from source:

```bash
git clone https://github.com/AI-MDE/mde.git
cd mde/tools
npm install
npm run build
npm link
mde --version
```

This is a development workflow, not the intended product installation experience.

## Promotion to root README

The root README should switch to the npm installation flow only after all of the following have been verified:

- `@ai-mde/mde` exists in the intended npm scope;
- `npm install -g @ai-mde/mde` succeeds on a clean machine;
- the global `mde` command is available;
- `mde init` copies the complete Method;
- the generated application points to `./method`;
- `mde workbench` starts from the generated application;
- upgrading MDE does not alter existing application Methods.
