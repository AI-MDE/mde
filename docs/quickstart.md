# Quick start

> **Current development path:** MDE is moving to a one-time global workstation installation. See [Installation model](installation.md) for the agreed target. Until publishable packaging is implemented, use the source-build procedure below.

Requires Node.js 24 or newer. Start in the MDE product directory containing `docs`, `method`, and `tools`.

## Build and initialize from source

```sh
cd tools
npm install
npm run build
node bin/mde.mjs init /absolute/path/to/my-app
node bin/mde.mjs workbench /absolute/path/to/my-app
```

Keep the whole product directory: the build includes sibling Method and Docs in the distribution. Initialization asks about the Goal, Strategy, architecture, stack, and Git setup. Workbench opens its setup wizard when pointed at an uninitialized folder.

To register the local development command, run `npm link` from `tools`. Then use `mde init` and `mde workbench` directly. This clone/build/link sequence is a temporary development installation path; the target user experience is `npm install -g @ai-mde/mde` once per workstation, followed by `mde init <application>`.

## Work with AI

Open the initialized initiative in your AI tool and ask it to read `bootstrap.md`. Describe your intended result and provide a [business requirements story](guides/entering-business-requirements.md).

The root `mde.json` locates Specs, App, Work, Evidence, and Method. Work records a Goal and references a Method-owned Strategy. The AI follows the selected Strategy while performing the appropriate engineering Activities.

Requirements capture needed behavior and features. During design, AI determines how to implement them and prepares representative sample data for user viewing and prototyping. Record durable decisions in Specs and execution evidence in Work.

## Browse the result

Use Workbench to inspect Specs and Work. The Workbench needs no settings file; an application may add `app/workbench.json` to override its defaults, separate from the root locator. See the [documentation index](README.md) and [tools reference](../tools/README.md).
