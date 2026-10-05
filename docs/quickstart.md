# Quick start

> **Current development path:** MDE is moving to a one-time global workstation installation. See [Installation model](installation.md) for the agreed target. Until publishable packaging is implemented, use the source-build procedure below.

Requires Node.js 24 or newer. Start in the MDE product directory containing `docs`, `method`, and `tools`.

## Install

```sh
git clone https://github.com/ai-mde/mde 

cd mde
cd tools

npm install
npm run build

```
To Test:
```sh

mde --version

```

## Initialize an application folder


```sh

mde workbench

```
This will launch workbench, and will prompt you to 

Keep the whole product directory: the build includes sibling Method and Docs in the distribution. Initialization asks about the Goal, Strategy, architecture, stack, and Git setup. Workbench opens its setup wizard when pointed at an uninitialized folder.

To register the local development command, run `npm link` from `tools`. Then use `mde init` and `mde workbench` directly. This clone/build/link sequence is a temporary development installation path; the target user experience is `npm install -g @ai-mde/mde` once per workstation, followed by `mde init <application>`.

## What `mde init` creates

- `mde.json`, which locates the project's areas: Specs, App, Work, Evidence, and Method (its own copy of the Method).
- `work/goal.md` and `work/current/` (status, questions, findings), with the Goal and the Strategy you chose.
- `CLAUDE.md` and `AGENTS.md`, which send an AI agent to the Method's bootstrap, and the commands `/proceed`, `/verify`, `/review`, and `/release` for Claude Code (`.claude/commands/`).
- `.env` and `.env.example`: the project's ports (`MDE_WORKBENCH_PORT`, `WEB_PORT`, `API_PORT`). Give each project on the machine its own.
- A Git repository of its own, unless you chose otherwise.

## Work with AI

Open the project folder in your AI tool. Describe the result you want and give a [business requirements story](guides/entering-business-requirements.md), then type `/proceed`.

`/proceed` starts the work, or continues it, or, once a stage is done, moves to the next: Requirements, Architecture, Design, and on, taking the stages the Goal needs ([Goals and Strategies](goals-and-strategies.md)). After each stage the AI reports where it stands; moving on is your decision, and your approval. `/verify` checks the result against the Method, `/review` gathers your feedback, and `/release` prepares a release. You can correct the AI at any time.

Durable decisions go into Specs; the proof that the built application works goes into Evidence; Work records what is being done.

## Browse and try the result

Use the Workbench (`mde workbench`) to read the Specs and Work, run the application live, and give feedback: see [The Workbench](workbench.md). With a Prototype Goal, the application is usable as soon as its sample data exists ([Prototyping](prototyping.md)).

The Workbench needs no settings file; a project may add `workbench.json` at its root, beside `mde.json`, to override its defaults. See the [documentation index](README.md) and [tools reference](../tools/README.md).
