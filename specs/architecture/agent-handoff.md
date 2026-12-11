---
type: design
title: Handing a Goal to an agent — the folder, or MCP
status: decided (direction), design to detail
date: 2026-12-10
---

# Handing a Goal to an agent: the folder, or MCP

## Decided (Ralph, 2026-12-10)

The Workbench hands a Goal to an AI agent in one of two ways, and only these two:

| | How the agent works | For |
|---|---|---|
| **A. The folder** (built) | The agent runs with access to the project folder. The user copies the prompt the Workbench gives, pastes it into the agent, and the agent reads `bootstrap.md` and writes its results to the folder; the Workbench shows them from the files | Local agents: Codex, Claude Code, Cursor |
| **B. MCP** (to build) | The Workbench serves the project as an MCP server. The user gets a link and a key, adds them to the agent, and the agent reads its instructions and writes its results through the server's tools | Agents without the folder: ChatGPT, Claude on the web, any MCP client |

**Not taken:**
- **Running the agent as a process and monitoring it:** it ties the Workbench to particular command-line agents, and B's call log gives the same view for any agent.
- **A plain HTTP API (OpenAPI, Custom GPT Actions):** what MCP does, tied to one vendor's import.
- **Git as the channel** (a cloud agent clones, pushes, opens a pull request): not needed now.
- **SSH:** read-only is useless (the agent must write); write access is the whole machine.

## A. The folder (built)

The setup wizard (`public/wizard/wizard.js`) creates the project: `bootstrap.md`, `AGENTS.md` (and `CLAUDE.md`), `mde.json`, the Method, the Goal and Strategy in `work/`. Its last screen says what to type to the agent opened in the folder. Proven in the benchmarks (Codex in `req`, `req2`).

## B. MCP (to build)

### The hand-off

After the Goal is set, the wizard's last screen (and the Workbench, for an existing project) offers **Connect an agent**: the MCP URL and a key, and a prompt to paste ("Build the Goal of this project, following its bootstrap"). The user adds the URL and key to the agent as an MCP connector.

### The tools and execution

The agent uses the project-scoped MCP interface to read, list, write, delete and search files; run approved engineering programs; poll or cancel jobs; and inspect project status. Commands and tests execute on the server against the same project. See [MCP server design](../design/workbench/mcp-server.md) for the canonical tool contract and acceptance criteria.

### Safety and access

The Workbench generates an expiring, revocable key for the selected project and Goal with read/write/execute scopes. The agent receives the MCP URL and configures the key in its client. All paths and jobs are scoped to that project. Commands run in an isolated, non-root environment, not the host. A program allowlist is not a sandbox. Calls and outcomes are logged outside the project. Apache and PM2 deployment are delegated to the proposed MDE deployment command and a restricted privileged helper, not exposed as MCP administration tools.

### Reaching the Workbench

Streamable HTTP over HTTPS via an operator-configured proxy or tunnel. Client authentication compatibility must be verified. The first standalone prototype is for loopback development; the Workbench connection UI and production isolation remain to implement.
