# Installation model

> **Status:** The packaging is in place (see [Release packaging requirements](#release-packaging-requirements)), but MDE is not yet published to npm. Until it is, use the source-build instructions in [Quick start](quickstart.md) or the [Tools README](../tools/README.md).

## Install from a checkout

MDE requires **Node.js 24 or newer** for both building and running. Check `node --version` before installing. Node 18 cannot run the build script: it fails because `node:module` does not export `stripTypeScriptTypes`.

### Ubuntu: install Node 24

If you do not already have nvm, install it as your regular user using the [official nvm installer](https://github.com/nvm-sh/nvm#install--update-script):

```bash
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
```

Load nvm into the current shell, install Node 24, and make it the default:

```bash
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm install 24
nvm alias default 24
nvm use 24
node --version                 # must show v24.x.x
```

Run the following npm commands without `sudo` when using nvm.

### Build and install MDE globally

For a new checkout:

```bash
git clone https://github.com/AI-MDE/mde.git
cd mde/tools
npm install                   # prepare automatically runs the build
npm install -g .              # install this checkout globally
mde --version
```

For an existing release checkout on Ubuntu:

```bash
nvm use 24
cd /var/www/html/mde/release/tools
npm install
npm install -g .
hash -r
mde --version
```

The `.` explicitly selects the current folder. `npm install -g mde` requests a different package named `mde` from the registry; it does not install this checkout. Keep the whole checkout, including its sibling `method/` and `docs/` directories. The global installation normally links to this folder.

### If the command still reports an old version

In Bash, clear cached command paths and inspect the active installation:

```bash
hash -r
node --version
type -a mde
npm list -g --depth=0
node -p "require('./package.json').version"  # run from the checkout's tools/
mde --version
```

nvm keeps global npm packages separately for each Node version. Select Node 24 before installing MDE. `type -a mde` shows whether an older executable or shell alias takes precedence; the tools version reported by `mde --version` should match this checkout's `package.json`. If the checkout itself is old, update it to the intended release before rebuilding and reinstalling.

## Objective

MDE is a workstation-level engineering product. A user should install MDE once and use that installation to create and operate many application repositories.

Application repositories must not contain their own installation of the MDE engine. They do, however, own a complete editable copy of the MDE Method so that the meta-model, strategies, workflow, rules, defaults, and related knowledge can be adapted for that application.

## Target user experience (after npm publication)

Create an application without installing anything first:

```bash
npx @omnibuilder/mde init insurance-app
```

`npx` fetches the CLI, runs `mde init`, and leaves nothing installed. The new application's `package.json` names the
framework packages (`@omnibuilder/runtime`, `@omnibuilder/pages`, …) by version, so its `npm install` gets them from
npm. To keep using `mde` (the Workbench, `mde verify`), install it once instead.

Install MDE once on the workstation:

```bash
npm install -g @omnibuilder/mde
```

Verify the installation:

```bash
mde --version
```

Create an application:

```bash
mde init insurance-app
```

Then work from the application directory:

```bash
cd insurance-app
mde workbench
```

The user should not need to clone the MDE repository, compile TypeScript, run `npm link`, or install MDE separately in each application.

## Workstation model

Conceptually, the workstation contains one MDE installation and any number of independent application repositories:

```text
workstation
├── MDE installation                         installed once
│   ├── compiled engine / CLI
│   ├── Workbench
│   ├── canonical Method
│   ├── templates
│   └── documentation
│
└── projects
    ├── insurance-app
    │   ├── method                           application-owned copy
    │   ├── specs
    │   ├── evidence
    │   ├── work
    │   ├── app
    │   └── mde.json
    │
    └── hr-app
        ├── method                           application-owned copy
        ├── specs
        ├── evidence
        ├── work
        ├── app
        └── mde.json
```

The physical location of the global npm package is controlled by npm and the operating system. MDE should not require users to manage that location manually; the `mde` command on the workstation PATH is the supported entry point.

## Central MDE installation

The published MDE package contains the executable product and a canonical copy of the Method:

```text
@omnibuilder/mde
├── bin
├── dist
├── method
├── templates
├── docs
└── package.json
```

The TypeScript build is performed as part of MDE release packaging. Published users receive compiled executable code rather than building the product themselves.

The central `method/` directory is the current standard Method supplied by the installed version of MDE. It is the source used when an application is initialized; it is not the live Method used by an existing application.

## Application initialization

`mde init <application>` creates the application workspace and copies the complete canonical Method from the central MDE installation into the new application.

Conceptually:

```text
central MDE installation
└── method/
        │
        │ copy during mde init
        ▼
application/
└── method/
```

After initialization, the application's `method/` directory belongs to that application. MDE reads and follows the local Method while working in that repository.

The application can therefore modify or extend its own:

- meta-model and concept definitions;
- strategies and gates;
- workflow and behavioral rules;
- features and defaults;
- templates and other Method knowledge.

The local Method is version-controlled with the application and can evolve independently of the workstation installation.

## Separation of ownership

The boundary is intentional:

```text
Central MDE installation
  owns:
    engine
    CLI
    Workbench
    canonical Method template
    product templates and documentation

Application repository
  owns:
    copied Method
    meta-model customizations
    specifications
    architecture and design knowledge
    evidence
    work history
    generated / maintained application
```

MDE is therefore installed once, while the Method is copied once per application.

## Application dependency model

The application must not depend on `@omnibuilder/mde` in its own `package.json` merely to run MDE commands. MDE is a workstation tool.

The application's own package files contain only dependencies needed by the generated or maintained application, such as its chosen backend, UI framework, persistence libraries, and test tools.

## Version awareness

MDE has two versions that move independently:

- **Tools** — the CLI and Workbench, versioned in `tools/package.json`.
- **Method** — versioned in `method/VERSION.md`. Because each application owns a copy of the Method, its `method/VERSION.md` says which Method version the application has.

`mde --version` states both, for example `mde 0.2.0, method 0.3.0`. An application's `mde.json` records the tools version that created it:

```json
{
  "mde": {
    "createdWith": "0.2.0"
  }
}
```

`mde update-app` reads the application's `method/VERSION.md` (from) and the installed Method's (to), and updates the application's copy with the rest of the Method. Applications created before `VERSION.md` existed fall back to the older `mde.json` `methodBasedOn` field, which `update-app` removes once the Method carries its own version. None of this pins an application-local MDE engine; it records provenance so the installed MDE can report what changed.

## Updating MDE

A workstation upgrade updates the central product only. For a checkout installation, update the checkout to the intended release, then run from its `tools/` directory:

```bash
npm install
npm install -g .
mde --version
```

After npm publication, registry installations can instead use:

```bash
npm install -g @omnibuilder/mde@latest
```

Updating MDE must never silently replace an application's `method/` directory.

To bring an application up to the installed MDE, say **`mde update`** to its AI agent: the agent runs the tool below, merges what the application changed, reads what changed in the Method, and brings the application in line ([`mde update`](../method/commands/update.md)). The tool on its own, from the application (or with its path):

```bash
mde update-app --dry-run   # show what would change, write nothing
mde update-app             # apply it
```

`update-app` compares each file of the application's `method/` with the Method the installed MDE ships and with a baseline recorded when the file was installed (`method/.mde-method.json`):

- A file MDE changed and the application did not is updated, and a file MDE added is added.
- A file the application changed is **never overwritten**. If MDE changed it too, or the application has no baseline to tell, upstream's version is saved beside a report in `work/current/method-update/` so the user can review and merge.
- Layout files that newer versions expect (for example `work/current/README.md`, `work/current/questions.md`, `specs/README.md`) are created when missing, and an older `work/current.md` is moved to `work/current/README.md`.
- Only the files the update touched are committed (use `--no-commit` to skip).

It never calls an AI. When something changed it prints a prompt to give your AI so it can assess the impact on the application.

## Release packaging requirements

Before this installation model becomes the README default, the product packaging must provide all of the following:

| Requirement | Status |
|---|---|
| Publishable package metadata using the MDE product name, not the earlier MDEX naming | done: `@omnibuilder/mde` |
| An `mde` executable exposed through `package.json` `bin` | done |
| Compiled CLI, Workbench, and runtime output in the published package | done: `dist/` |
| The canonical `method/` tree (and `docs/`) in the published package | done |
| `mde init` copies the complete Method into the application | done |
| Application work uses the application's Method, not the package's | done |
| Version and provenance recorded in the initialized application | done: `method/VERSION.md`, `mde.json` `createdWith`, `method/.mde-method.json` |
| Upgrades never overwrite application-owned Method content | done: `mde update-app`, with tests |
| Installation and initialization tested on each supported operating system | open |
| Published to npm, and installed from the registry on a clean workstation | open |

`mde update-app` does not yet bring everything a newer `mde init` creates to an existing application: it does not write `CLAUDE.md` or `.env`, or move diagrams from the old `specs/diagrams/` or `docs/diagrams/` into their sections.

Once these conditions are satisfied, the top-level README should replace the clone/build/global-install instructions with the two-command user model:

```bash
npm install -g @omnibuilder/mde
mde init <application>
```

The repository clone, dependency installation, TypeScript build, and development linking steps remain valid for MDE contributors, but they are not part of the normal product installation experience.
