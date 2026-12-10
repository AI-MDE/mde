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

### The tools

The Method's agent works by reading pages, writing files and running checks; the tools are those, and nothing else:

| Tool | Does |
|---|---|
| `bootstrap` | The project's `bootstrap.md`, the agent's first read |
| `read` | A file of the project or of its Method, by path |
| `list` | A folder's entries |
| `write` | A file, whole; only under the paths the Method lets the agent write (`specs/`, `work/`, `app/`, `diagrams/` …) |
| `run` | One of the named `mde` commands (`verify --current`, `prepare`, `check` …), its output returned; no shell |
| `status` | The Goal, the Targets and their state (`work/targets.json`), the last verification |

### Safety

- **A key per project and Goal,** with an expiry; revoked from the Workbench.
- **Writes only under the allowed paths;** nothing outside the project.
- **No shell:** only the named commands.
- **Every call logged** and shown live in the Workbench: what the agent read, wrote and ran.

### Reaching the Workbench

A remote agent needs the server on the internet: a tunnel for a local Workbench (Cloudflare Tunnel, ngrok), or a hosted Workbench. HTTPS only.

### To decide when designing it

- MCP's transport (Streamable HTTP) and authorization (a bearer key, or OAuth where the agent requires it).
- Whether `write` takes whole files only, or also edits.
- The tunnel: started by the Workbench, or by the user.
- Cost: an agent working by calls reads and writes one file per call, so a Goal costs more tokens than in the folder; to be measured (`mde cost`).
