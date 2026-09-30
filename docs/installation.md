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
