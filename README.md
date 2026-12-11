# MDE — Method-Driven Engineering with AI

**Describe the business. MDE and your AI agent turn it into specifications, a running prototype, a built application, and the evidence that it works.**

MDE gives an AI coding agent (Claude Code, Codex, and others) an engineering method to follow, and gives you a Workbench to see, run, and steer what it builds. It isn't a prompt collection, and it isn't a code generator you have to trust blindly. Important decisions are recorded where you can review them; you choose how closely to steer the work, and claims of success must be supported by applicable verification.

![The MDE Workbench: an entity's specification, its relationships, and its history](docs/assets/workbench/entity-spec.png)

## MDE in a nutshell

MDE closes the gap between business intent and executable software from both directions: it turns informal conversations into structured business specifications, and raises implementation to the level of reusable, engineered and tested capabilities. AI concentrates on composing, configuring, integrating and implementing what is unique to the application rather than repeatedly generating equivalent code.

MDE brings together the **Method** (deliverables, methodology, templates and quality gates), **Workbench** (explore, monitor, direct, review and collaborate), **MDEX Runtime** and **UI framework** (reusable application components), and **Omni Workflow** (independent business process engine, where needed).

**The goal is better software, not more code.**

See the [product summary and component diagrams](docs/product-summary.md#mde-in-a-nutshell) and [what the Method supplies](method/README.md#the-method-in-a-nutshell).

## What you get

- **Specifications you can read.** The AI writes your business story up as a domain, capabilities, entities, use cases, roles, and business rules, plus the diagrams that show them: the data model, each entity's lifecycle, and who does what. They're plain Markdown in your repository, linked to each other and versioned with the code.
- **A prototype that runs before anything is built.** The MDE runtime runs the entity specifications as written, against sample data. You browse real-looking records, act as each role, and correct the model while correcting is cheap.
- **A real application, built to an architecture you chose.** The AI reuses the selected framework's capabilities and builds what is missing, following the Method's Targets: what good looks like for an API, for persistence, for a web UI, for tests.
- **Evidence instead of claims.** `mde verify` builds the application, runs its tests, measures coverage against the specifications, and writes it all up on one page. You see how many of the specified operations, use cases, and rules are built and tested, and what's still missing. A second agent then audits what no script can judge.

![The Evidence page: build, tests, and coverage of the specifications](docs/assets/workbench/evidence.png)

In the serviceProvider sample, that page reads: 87 of 87 API operations tested, 15 of 15 use cases, 12 of 12 business rules, and 98% of the backend code exercised by the tests.

## How it works

You set a **Goal** ("Build the first version of the service-provider application") and choose a **Strategy**. Then you type `/proceed`.

The Goal's result (Requirements, Design, Prototype or Build) and scope determine applicable Targets and where the work stops. The selected Strategy determines the approach, verification and audit rigor.

| Strategy | Purpose |
|---|---|
| **Streamlined** (earlier Prototype) | Explore requirements or demonstrate a prototype; whole-goal Evidence is optional. |
| **Guided** | Design or build within the agreed architecture, with staged verification and selected independent audits. |

The agent verifies each piece as written. `mde proceed` pauses at each step; `mde go` continues through passing steps until the Goal is reached or a decision blocks progress. The user owns consequential decisions and release acceptance.

Three kinds of checking, with three different actors:

- **Verify** is what MDE does by script: build, tests, coverage, schema, diagrams.
- **Audit** is a second AI agent, one that didn't build the work, judging what no script can.
- **Review** is yours: your decisions on the work, through the Workbench and `/review`.

![Work: the Goal, the stage, what was approved, and what's next](docs/assets/workbench/work.png)

## Quick start

MDE needs Node.js 24 or newer. Check `node --version` first; for Ubuntu setup, see [Install Node 24](docs/installation.md#ubuntu-install-node-24). Until it's published to npm, build it from source:

```sh
git clone https://github.com/AI-MDE/mde.git
cd mde/tools
npm install           # automatically builds via prepare
npm install -g .      # installs this checkout; keep the dot
mde --version
```

Create an application, and open the Workbench:

```sh
mde init my-app       # asks for the Goal, the Strategy, the architecture, and the stack
cd my-app
mde workbench         # http://localhost:3091
```

Open `my-app` in your AI tool, tell it about the business in a few plain paragraphs ([how to write it](docs/guides/entering-business-requirements.md)), and type `/proceed`.

## What's in a project

```text
my-app/
  mde.json      the map of the project's areas
  specs/        what the application is: requirements, architecture, design
  app/          the application itself: code, data, its own docs
  work/         what's being done: the Goal, the status, questions, findings, your reviews
  evidence/     the proof that it works: test reports, coverage, audits
  method/       the project's own copy of the Method, which it can adapt
```

## Documentation

- [Quick start](docs/quickstart.md): install, create a project, and start the work.
- [The Workbench](docs/workbench.md): reading the project, running it live, the Evidence page, and giving feedback.
- [Goals and Strategies](docs/operating-concepts.md#goal--what-outcome-we-are-pursuing): how the work moves, stage by stage, and how it's checked.
- [Prototyping](docs/prototyping.md): from a business story to a running prototype.
- [Writing the business story](docs/guides/entering-business-requirements.md): what to tell the AI, with examples.
- [Product summary](docs/product-summary.md): why MDE, and how teams adopt it.
- [Operating concepts](docs/operating-concepts.md): the Meta-model, Architecture, Goal, Strategy, and Work, and how they fit together.
- [Installation](docs/installation.md): the installation model, and keeping a project's Method up to date.
- [All documentation](docs/README.md)

## Status

MDE is in active development. The Method and tools are used to build sample applications end to end, but MDE isn't yet published to npm, and its installation hasn't yet been tested on every operating system. Expect changes between versions; `mde update-app` brings a project's Method up to date without overwriting your own changes to it.

MDE is released under the MIT licence.
