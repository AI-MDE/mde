# The Workbench

The Workbench is the human interface to the Software Factory. Its five responsibilities are:

| Responsibility | Purpose |
|---|---|
| **Explore** | View the project repository and its artifacts: specifications, models, code, documentation, tests and Evidence. |
| **Monitor** | Monitor the Goal, work progress, status and quality gates; understand where the work stands. |
| **Direct** | Instruct and guide AI, make decisions and determine the next action. |
| **Review** | Review outputs, try the running application, inspect Evidence and provide feedback. |
| **Collaborate** | Communicate with the team and AI through shared project artifacts, reviews, annotations and available messaging integrations. |

You and the AI work on the same project files. The Workbench shows Specs, Work, Evidence and Method, and the running application when available. Collaboration and AI guidance depend on enabled components and integrations; the agent can also be directed through its own interface. See the [Product Summary](product-summary.md#b--workbench-assists-people) for the presentation view.

Start it from the project folder, or name the folder:

```sh
mde workbench                 # the current folder
mde workbench path/to/app     # another one
```

It opens on `http://localhost:3091`, or the port in the project's `.env` (`MDE_WORKBENCH_PORT`; see [Ports](#ports)). One Workbench serves several projects: switch with the project selector at the top left, or open `/picker`. Each browser remembers its own project, so a new browser or device starts on the folder the Workbench was started from until you pick one.

![The Workbench: the tree, an entity's specification, and its details](assets/workbench/entity-spec.png)

## Hosted Workbench (review implementation)

For a server, hosted mode serves projects within one filesystem root, with a separate human access key per project:

```sh
mde workbench-key /home/mde/apps/hr --root /home/mde/apps
export MDE_WORKBENCH_PUBLIC_ORIGIN=https://workbench.example.com
mde workbench --root /home/mde/apps --secure
```

Enter a project's key to open that folder only. To switch projects, sign out or visit /auth/login and enter the other project's key. Restart the service after generating or rotating a key. An MCP agent still receives its own project-scoped credential. Configure a dedicated HTTPS origin and a restricted Linux service account/container. See the [hosted access design](../specs/design/workbench/project-access.md) for operator prerequisites, implementation limitations and acceptance requirements. Do not expose the review prototype remotely before security testing is complete.

## The screen

| Where | What |
|---|---|
| Top bar | the project selector; the active review; search (scoped to All, Specs, App, Method, …); **Set user** (who you are acting as, see [Live](#live-the-application-running)); ✨ AI Assist |
| Left | the tree of the project's areas (Specs, App, Work, Evidence, Method), and MDE Docs, this documentation; below it, the changed files, and Types, Tags, and Graph |
| Middle | the open pages as tabs, then the open document, with its toolbar: ⚡ **Live**, **Annotate**, ✏️ **Edit**, and the table of contents |
| Right | Details of the open file (path, dates, relationships), and the review form when a review is active |

Ctrl+B hides the tree. The theme (Auto, Light, Dark) is at the bottom left.

## Reading the project

Click a file in the tree to read it. Links between Specs work as links: an entity's relationship opens the related entity, a use case's actor opens the role. Clicking a **folder** opens its view, or its README when it has none:

- **Specs → requirements, architecture, design**: an overview of that area.
- **Work**: the Goal, its Targets and the stage reached (`work/targets.json`), the status, open questions, and progress.
- **Evidence**: the Evidence dashboard (see [Evidence](#evidence-what-has-been-proven)).
- **App**: the application's own home (see [The App view](#the-app-view-start-and-launch)).

**Tabs** hold the pages you are working with, so you need not navigate back and forth. A page you open shows in the *preview* tab (its name in italics, with a 📌), which the next page you open replaces: walking through files, or a review's pages, leaves one tab. To keep a tab, click its 📌 or double-click it; double-click a page in the tree, or open it with Ctrl+click (⌘+click) or a middle click, to open it in a kept tab straight away. Editing, annotating, or suggesting on a page keeps its tab too. The next page then opens in a new preview. Clicking a page that is already open goes to its tab; each tab comes back where you had scrolled. × or a middle click closes a tab; ▾ lists them all when they no longer fit. The tabs are remembered per project, in this browser.

**Changed files** lists what changed on disk while you were watching (the AI's edits as they happen); click one to open it. The Workbench refreshes on its own as files change.

## Evidence: what has been proven

Click **Evidence** in the tree to see what `mde verify` and the audit found, as a dashboard: the verdict at the top, then one card per item, grouped as Build and tests, Built and tested, Conformance, and Audit. Each card states its count against what the Specs want ("87 of 87 operations tested (100%)"), says in one sentence what it proves, and opens its report: the test scenarios, the coverage requirement by requirement, a check's findings, an audit's verdicts. A warning says when the Evidence is older than the code or the Specs it describes.

![The Evidence dashboard](assets/workbench/evidence.png)

## Live: the application running

The MDE runtime runs the entity Specs as written, against the project's JSON data (`app/data/`), with no code. Open an entity and click ⚡ **Live ↗**: its data opens in the **Entity Data** window, beside the Workbench (every Live click reuses that window). Each capability there also lists its **use cases**: one opens its walkthrough, its flow with each operation it invokes to run against the data, as the user and role you act as.

- On the left, the project's entities, grouped by capability, each group led by its **◇ Logical data model**.
- In the middle, the entity, with a brief description under its name, as a **Profile**: the record list with the selected record's related records beneath it, and the record itself beside it. **Grid** shows the list alone.
- On the right, the selected record's **System** details: its key, audit fields, history, and notes to the designer.
- The page starts **read-only**; the ✏️ toggle shows the Create, Edit, and operation buttons (Deactivate, Approve, …).

A use case's walkthrough shows its goal, actors, preconditions, and flow, then each entity operation it invokes, to run in the order the flow needs: Create opens the entity's form, Read its records, a transition runs on a record it applies to. In the application's own pages, each use case is a wizard (see [The App view](#the-app-view-start-and-launch)).

What you may see and do follows the entity's Authorization table for the role you act as. Choose it with **Set user** in the top bar. For development, **Bypass authorization** there skips the role checks for the Workbench's own requests (a *bypass* badge shows while it is on).

## The App view: Start and Launch

Click **App** in the tree. The App view runs the application's own scripts (`mde:build`, `mde:test`, `mde:start`, declared in `app/package.json` or the project root's):

- **Start** starts the application and shows its output; **Stop** ends it.
- **Launch** opens it in the browser, at the address the project declares (for a prototype's pages, `http://localhost:${WEB_PORT}`).
- **Build** and **Test** run the build and the tests; their results are kept for the session. `mde verify` records them as Evidence.
- The development **sign-in accounts**, when the application has a sign-in, are listed from `app/data/accounts.md`.

A prototype's generated pages live here. They have no sign-in: choose the role from the **Role** menu in the pages' header.

## Feedback

There are several ways to tell the AI what is wrong, none of which holds the work up.

- **Annotate** a page: click **Annotate** in the document toolbar, then click the part of the page you mean, write a note, and optionally attach a screenshot. Notes are kept in `work/notes/`; the count beside the tree shows them all.
- **Suggest edits in place**: click **✍ Suggest** in the document toolbar, and the page's text becomes editable: type over words, delete them, add new ones, as in a word processor (the page's links don't react meanwhile, and Enter doesn't split a paragraph). Click **✓ Done**: every change becomes a suggestion, saved as your annotation, and the page shows the file's own text again with your changes drawn on it, deleted words struck through in red and new words underlined in green. **Cancel** (or Esc) discards the edits. The file is never changed.
- **Mark up text**: select some text in a document and click **Annotate**, or click **Annotate** first and then select the text. Choose **Replace** (and type the new text), **Delete**, **Insert after** (and type what to add), or **Comment**. The file is never changed: the change is kept as your annotation, and the page shows it as markup, with deleted text struck through in red and new text underlined in green. Click a markup to open it; closing the annotation hides its markup.
- **Review** a set of Specs: from the review menu in the top bar, create a review of Requirements, Architecture, Design, or App. By default it reviews the working tree against the last commit, and shows how many files changed before you create it. Then step through its concepts (◀ ▶ in the right panel), giving each a status (Looks correct, Needs change, Needs clarification, Not applicable) and a note. Reviews are kept in `work/reviews/`.
- **Ask** with ✨ **AI Assist**, about the page on screen. **End-User** explains the application; **Designer** answers about the model and how to change it. **Pop out** moves the conversation to its own window, and **Dock** brings it back. Each answer shows the tokens it used.

## Working with AI: three access methods

Open **AI Assist** in the top bar, then expand **AI access methods**.

| Method | How to use it |
|---|---|
| AI Assist | Chat directly in the Workbench using the configured Claude or Codex CLI; End-User and Designer are chat modes, not connection methods. |
| Local agent | Open the project folder in an agent with filesystem access. Copy the local agent prompt from the panel. |
| External agent (MCP) | For agents without folder access, copy the MCP prompt and configure an authorized MCP connection in the external client. |

The MCP prototype is local-only: an operator starts the service for a disposable project, configures its key, and connects a compatible local client. Do not expose the prototype to the Internet. The Workbench does not yet create or revoke MCP keys or display verified connection status. The planned Connect an agent workflow will bind read/write/execute permissions and expiry to a selected project and Goal. See the [agent hand-off architecture](../specs/architecture/agent-handoff.md) and [MCP design](../specs/design/workbench/mcp-server.md). Never paste access keys into chat.

## Ports

Every port is set in the `.env` at the project root (`mde init` writes it, with a committed `.env.example`):

```sh
MDE_WORKBENCH_PORT=3091   # the Workbench for this project
WEB_PORT=5173             # the web pages (a prototype's, or the application's frontend)
API_PORT=3000             # the API
```

Change a port there, never in source. A Workbench started with a configuration file may take its port from that file instead (see [Configuring the Workbench](#configuring-the-workbench)). A server whose port is busy stops with that error rather than moving to another, so Launch always opens the right application. Give each project on the machine its own ports.

## Configuring the Workbench

The Workbench reads its own configuration from `workbench.config.json` in the folder it was started for, or from the file named with `mde workbench --config <file>`. It applies to every project the Workbench serves; a project's own `workbench.json` configures that project. With no file, every plugin is on and any project may be opened.

```json
{
  "port": 3091,
  "host": "0.0.0.0",
  "site": false,
  "plugins": {
    "changedFiles": true,
    "edit": true,
    "aiAssist": "live",
    "logs": true
  },
  "accessRoot": "C:/work/apps",
  "folders": ["hr", "crm"]
}
```

| Setting | Off, it means |
|---|---|
| `port`, `host` | where the Workbench listens. `--port` and `--host` win over them; they win over `MDE_WORKBENCH_PORT` and `MDE_WORKBENCH_HOST` (the project's `.env`); without any, 3091 on every address |
| `plugins.changedFiles` | no file watching: no changed-files list, and no live refresh as files change |
| `plugins.edit` | read-only: no edit icon, and every write is refused except annotations, notes, reviews, and AI Assist |
| `plugins.aiAssist` | `"demo"`: AI Assist answers with the prompt it would send, calling no AI; `"off"`: no AI Assist |
| `plugins.logs` | no log files (`logs/workbench.log`, `.server.log`); the console only |
| `accessRoot` | only projects inside this folder are served |
| `folders` | only these project folders are served (relative to `accessRoot`, or to the file) |
| `site` | the preset for showing projects to readers: every plugin off, AI Assist in demo mode, no setup wizard, and no opening a folder by path |

`mde workbench --site` turns the `site` preset on whatever the file says.

Two ready-made files ship with the tools, in `tools/config/`: `workbench.full.json` (every plugin on, port 3091) and `workbench.readonly.json` (the site preset, port 3092, so both can run side by side, serving only the projects inside its `accessRoot`: `../../..` from the file, the workspace that holds `mde/`; set it to where your projects live). Start one with `mde workbench <project> --config tools/config/workbench.readonly.json`, or from `tools/` with `npm run start:readonly -- <project>` (or `start:full`). To keep the read-only one running, use PM2: `pm2 start config/pm2.readonly.config.cjs` from `tools/` (it opens on the workspace, or the folder `MDE_READONLY_PROJECT` names; `pm2 save` and `pm2 startup` bring it back after a reboot). The picker and the project selector list only the projects the configuration allows; any other answers "not found". Read-only (the site preset) with an `accessRoot` or `folders`, they list the project folders under the root (or those folders), by their path from it, and offer no *Open folder* or *New folder*.

## On a phone

The Workbench works on a phone. The tree and the details panel slide in over the page: open the tree with the ☰ button at the top left, and it closes again when you pick a file or tap beside it. The tabs show as icons, the active one named; ▾ lists them by name.

## When something looks wrong

- **A page stays blank or "Failed to fetch"**: the Workbench process has stopped; start it again.
- **Launch opens a different application**: two projects use the same `WEB_PORT`, or an old development server still holds it. Give the project its own port in `.env`, or stop the old server.
- **The Entity Data window shows no records**: the role you act as may not see them. Check **Set user**, or turn on **Bypass authorization**.
