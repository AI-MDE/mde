---
type: design
title: Three ways of working with AI — AI Assist, local agent and MCP
status: decided (direction), design to detail
date: 2026-12-10
---

# Three ways of working with AI

## Decided (Ralph, 2026-12-10)

The Workbench supports three ways to work with AI. AI Assist is the built-in conversation; the other two hand the Goal to an external agent. All engineering agents work against the same project and Method.

| | How the agent works | For |
|---|---|---|
| **AI Assist** (built) | The Workbench invokes its configured Claude or Codex CLI, with page context and End-User or Designer mode | Chat inside the Workbench |
| **A. The folder** (built) | The agent runs with access to the project folder. The user copies the prompt the Workbench gives, pastes it into the agent, and the agent reads `bootstrap.md` and writes its results to the folder; the Workbench shows them from the files | Local agents: Codex, Claude Code, Cursor |
| **B. MCP** (to build) | The Workbench serves the project as an MCP server. The user gets a link and a key, adds them to the agent, and the agent reads its instructions and writes its results through the server's tools | Agents without the folder: ChatGPT, Claude on the web, any MCP client |

**Not taken:**
- **A dedicated builder-process orchestration interface:** not required for external agent hand-off; AI Assist retains its existing CLI-backed chat, and MCP provides agent-independent access.
- **A plain HTTP API (OpenAPI, Custom GPT Actions):** what MCP does, tied to one vendor's import.
- **Git as the channel** (a cloud agent clones, pushes, opens a pull request): not needed now.
- **SSH:** read-only is useless (the agent must write); write access is the whole machine.

## A. The folder (built)

The setup wizard (`public/wizard/wizard.js`) creates the project: `bootstrap.md`, `AGENTS.md` (and `CLAUDE.md`), `mde.json`, the Method, the Goal and Strategy in `work/`. Its last screen says what to type to the agent opened in the folder. Proven in the benchmarks (Codex in `req`, `req2`).

## B. MCP (to build)

### The hand-off

The AI Assist panel exposes **AI access methods**: its existing chat, local folder access, and external MCP. The local and MCP paths provide copyable prompts. The current prototype requires the operator to start the local MCP service and configure its key; the UI does not issue keys or imply a connection exists. In the production hand-off, **Connect an agent** will show the project, Goal, permissions, expiry, MCP URL and one-time key, with revocation and activity monitoring. The user configures that key in the MCP client.

### The tools and execution

The agent uses the project-scoped MCP interface to read, list, write, delete and search files; run approved engineering programs; poll or cancel jobs; and inspect project status. Commands and tests execute on the server against the same project. See [MCP server design](../design/workbench/mcp-server.md) for the canonical tool contract and acceptance criteria.

### Safety and access

In hosted mode, the owner enters the key for one project in the [project-scoped Workbench](../design/workbench/project-access.md). Access to a different project requires its own key. This human credential is never an MCP credential. Agent authorization is project-scoped. The Workbench remains installed and available; MCP does not require the browser interface to be running.

The Workbench generates an expiring, revocable key for the selected project and Goal with read/write/execute scopes. The agent receives the MCP URL and configures the key in its client. All paths and jobs are scoped to that project. Commands run in an isolated, non-root environment, not the host. A program allowlist is not a sandbox. Calls and outcomes are logged outside the project. Apache and PM2 deployment are delegated to the proposed MDE deployment command and a restricted privileged helper, not exposed as MCP administration tools.

### Reaching the Workbench

Streamable HTTP over HTTPS via an operator-configured proxy or tunnel. Client authentication compatibility must be verified. The standalone prototype is for loopback development. The Workbench access-methods UI is added on the review branch; secure operator authorization, key issuance/revocation, connection state, activity integration and production isolation remain to implement.
