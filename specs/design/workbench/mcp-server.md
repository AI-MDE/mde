---
type: design
title: The Workbench's MCP server — remote engineering workspace
status: proposed (revised 2026-12-11)
---

# The Workbench's MCP server

Hand-off B of [agent hand-off](../../architecture/agent-handoff.md): an agent without local access to the project folder works remotely through MCP. MDE supplies the Method; MCP supplies generic engineering services. All writes, commands and tests use the same server-side project and environment.

The human owner first authenticates to one project in the [hosted Workbench](project-access.md) with that folder's own key. The browser session cannot access other projects; an issued MCP key is separately restricted to one project and Goal. CLI and Workbench should share the authorization service; MCP can run independently of the browser interface.

## Authorization: connect an agent

In the Workbench, select an existing project and Goal, choose read/write/execute permissions, set an expiry, and generate a random high-entropy key. Show the MCP URL and key once, plus the prompt "Build this project's Goal: start with bootstrap." Configure the key in the client, never in chat or a URL. Store only its hash and scope outside the project. A key is bound to one project and Goal, not a caller-supplied path. Revocation, expiry and scope are enforced on every request; revoke cancels that connection's active jobs. Log tool calls, paths, command arguments, job lifecycle and outcomes without secrets or source contents. Show these in the Workbench. Client-dependent authentication (e.g. OAuth) may require a compatible bridge; a static bearer key is the initial contract, not a guarantee of ChatGPT connector support.

## Environment and deployment boundary

Linux, Node.js 24+, MDE/MDEX and app dependencies are installed by the operator. Git, npm, grep/ripgrep and Playwright with a browser are available. Serve Streamable HTTP at /mcp, bind to loopback by default, and expose via an operator-configured HTTPS proxy or tunnel. The agent never administers the host.

Apache or a compatible proxy serves applications under URL folders. PM2 is the preferred application process manager. The proposed MDE CLI command `mde deploy` and restart/status/stop options own port assignment, base paths, PM2 lifecycle, proxy registration, config validation, graceful reload, health checks and URL reporting. The [Apache folder deployment Feature](../../../method/features/deployment/apache-folder-deploy.md) exists, but the CLI command is not yet implemented. Any privileged operations use an operator-installed, narrowly scoped helper that validates the project's registered route; no general sudo, Apache config editing or host restart via MCP. No separate Apache or PM2 MCP tools.

## Tool contract

| Tool | Input | Result |
|---|---|---|
| bootstrap | none | Project bootstrap.md; first read |
| list | path (default .) | Directory entries |
| read | path | Text and revision |
| write | path, content, optional expected revision | Whole-file write, new revision |
| delete | path, optional expected revision | Remove a file |
| search | pattern, path, literal (default true) | Bounded grep/ripgrep matches with file and line |
| run | program, args | Job ID; command runs in assigned project |
| run_status | jobId, output offset | State, bounded incremental output, exit code, next offset |
| run_cancel | jobId | Cancel the job and process group |
| status | none | Goal, work state, environment versions and verification references |

A run may invoke MDE, npm, Node, Git, grep/ripgrep and Playwright, using operator-configured programs and argument arrays, not a shell. It supports mde prepare, mde verify --current, npm test, npm run build and Playwright tests; browser interaction and HTTP smoke checks can initially run as scripts in the workspace. Separate interactive browser/HTTP tools and screenshot delivery are optional extensions. Return actual stdout/stderr and exit status, never claim success before the process finishes. Bound output, runtime, concurrent jobs and retained results. The agent can read generated Evidence but may not fabricate it; only the verification tool owns Evidence.

## Execution isolation

File tools reject absolute paths, traversal and symlinks; secrets, server logs and credentials are outside the workspace. Use revision checks to avoid overwriting changed files. File guards alone are not a sandbox: npm, Node, Git and test scripts can execute arbitrary project code. Run commands in a disposable, non-root container or equivalent OS isolation with only the assigned project mounted, a separate home, resource limits, restricted network, no Docker socket, cloud credentials or host administrative access. Keep the MCP host and credentials outside that execution boundary. Deployment requests cross a narrow separately authorized service boundary. Never expose a prototype on the Internet before these controls are verified.

## First implementation and acceptance

The standalone prototype under tools/mcp/ implements one configured project/key, scoped permissions, search, whole-file access, jobs and Streamable HTTP using the MCP SDK. It is a development harness, not the production authorization lifecycle, Workbench UI or sandbox. Required production acceptance: key expiry/revocation and cross-project denial, traversal and symlink rejection, real MCP client discovery and calls, mde prepare/verify and failing/passing application tests with captured exit status, Playwright browser test and URL/health verification through mde deploy. Record actual results. Until isolation and authentication integration are complete, use only a trusted disposable test workspace on loopback.
