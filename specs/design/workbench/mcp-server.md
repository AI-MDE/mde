---
type: design
title: The Workbench's MCP server — an agent without the folder builds the Goal
status: proposed (decisions 2026-12-10)
---

# The Workbench's MCP server

Hand-off B of [agent hand-off](../../architecture/agent-handoff.md): an agent that can't open the project folder
(ChatGPT, Claude on the web, any MCP client) works on it through the Workbench. **Kept simple.**

## Decided (Ralph, 2026-12-10)

- **Authentication: a bearer key.** No OAuth.
- **Access: everything under the project folder**, read and write. Nothing outside it.

## What it is

- **One endpoint** on the Workbench: `POST /mcp` (MCP's Streamable HTTP transport), on the Workbench's own port.
- **The key:** made by the Workbench for one project, shown once on the "Connect an agent" screen, sent by the agent
  as `Authorization: Bearer <key>`. Kept hashed in the project's Workbench settings (never in the project, never
  committed). Revoked there, which ends it at once. A request without the key, or with a revoked one, is `401`.
- **Reached from outside:** only through a tunnel the user starts (Cloudflare Tunnel, ngrok) to the Workbench's port.
  The Workbench starts none and opens nothing itself.

## The tools

| Tool | Input | Does |
|---|---|---|
| `bootstrap` | — | The project's `bootstrap.md`: the agent's first read, as in the folder |
| `read` | `path` | A file's text, by its path in the project (`method/…`, `specs/…`, `work/…`) |
| `list` | `path` (default the project) | A folder's entries: name, file or folder, size |
| `write` | `path`, `content` | Writes the file whole (made with its folders when missing) |
| `delete` | `path` | Removes a file |
| `run` | `command` | One of the `mde` commands the bootstrap names (`verify --current`, `prepare`, `check`, `authorization`, `cost`…), in the project; its output. No shell, no other program |

**Paths:** relative to the project folder. One that leaves it (`..`, an absolute path, a link pointing out) is
refused. Inside it, no other limit: the Method's rules about what the agent writes stay the Method's.

## Seen in the Workbench

- **Connect an agent** (the wizard's last screen, and the project's menu): the URL to give the agent (the tunnel's
  address + `/mcp`), the key with a Copy button, and the prompt to paste ("Build this project's Goal: start with the
  `bootstrap` tool."). Make a new key; revoke it.
- **The agent's calls, live:** each call, as it happens: the tool, the path or command, the time, and its outcome;
  `run`'s output on a click. Kept in `work/logs/mcp.log`, so the user sees what was done.
- The files the agent writes appear in the Workbench as any change in the folder does.

## Not in it

No OAuth, no per-path permissions, no edits by line (`write` is whole files), no running other programs, no
background agent started by the Workbench. Each can come later if a real use needs it.
