# Quick start

From nothing to an AI agent working on your application, in four steps.

## 1. Install MDE

MDE needs Node.js 24 or newer. Check `node --version` first; [Ubuntu setup](installation.md#ubuntu-install-node-24) includes installing nvm if needed. Until it's published to npm, build it from source, and keep the whole `mde` folder: the build includes the Method and these docs beside the tools.

```sh
git clone https://github.com/AI-MDE/mde.git
cd mde/tools
npm install           # automatically builds via prepare
npm install -g .      # installs this checkout; keep the dot
mde --version         # the tools' version, and the Method's
```

Once MDE is on npm, this becomes `npm install -g @omnibuilder/mde`, once per workstation ([Installation](installation.md)).

With nvm, run npm without `sudo`. For an existing release checkout or an old version still appearing after installation, see [Installation troubleshooting](installation.md#if-the-command-still-reports-an-old-version).

## 2. Create an application

```sh
mde init my-app
```

`mde init` asks for the Goal (what you want to achieve), the [Strategy](operating-concepts.md#strategy--how-mde-orchestrates-the-work) (Prototype, Guided, or Controlled), the architecture and the stack, and whether to create a Git repository. It creates:

- `mde.json`, the map of the project's areas: Specs, App, Work, Evidence, and Method (the project's own copy of the Method).
- `work/goal.md`, the Goal and the Strategy you chose; `work/targets.json`, the Targets it is held to and how far each has come; and `work/current/` (status, questions, findings).
- `CLAUDE.md` and `AGENTS.md`, which point any AI agent at the Method and name its commands.
- `.env` and `.env.example`, with the project's ports (`MDE_WORKBENCH_PORT`, `WEB_PORT`, `API_PORT`). Give each project on the machine its own.
- A Git repository, unless you chose otherwise.

You can also start from the Workbench: `mde workbench` on an empty folder opens a setup wizard that asks the same questions.

## 3. Tell the AI about the business

Open the project folder in your AI tool (Claude Code, Codex, or another agent). Describe the business and what people need to do in it, in a few plain paragraphs ([how to write it](guides/entering-business-requirements.md)), then type `mde proceed`.

The commands are text you type to the AI, the same in every agent. `mde proceed` starts the work, continues it, or, once a stage is done, moves to the next: Requirements, Architecture, Design, and on, taking only the stages the Goal needs ([Operating concepts](operating-concepts.md#stages)). As it produces each part, the AI verifies it and fixes what fails before calling it done. After each stage it reports where it stands; moving on is your decision, and your approval. You can correct it at any time.

The other commands:

- `mde verify`: builds and tests the application, checks the Specs and the code, and writes the Evidence; then hands the audit to a second agent.
- `mde audit`: a second agent, one that did not do the work, judges what no script can.
- `mde review`: the AI acts on your reviews and annotations from the Workbench.
- `mde release`: prepares a release, with your go-ahead.
- `mde update`: brings the project's Method up to the installed MDE, merges what the project changed, and brings the application in line with what changed.

## 4. Watch, try, and steer in the Workbench

```sh
mde workbench         # from the project folder; opens http://localhost:3091
```

Read the Specs as the AI writes them, run the application live against its sample data, see the Evidence, and annotate anything that's wrong: [The Workbench](workbench.md). With a Prototype Goal, the application is usable as soon as its sample data exists ([Prototyping](prototyping.md)).

Durable decisions go into Specs, the proof that the application works goes into Evidence, and Work records what's being done.
