# MDE remote engineering MCP prototype

**Local trusted development only. Do not tunnel or expose this server.** The command runner executes project code as the server's OS user. It is not a sandbox. Use a disposable workspace and non-root user with no production or cloud credentials. Production must isolate the worker from the MCP server and host, implement Workbench key issuance/revocation, and verify authentication compatibility. See ../../specs/design/workbench/mcp-server.md.

From tools/mcp, on Linux with Node 24+ and ripgrep:

    npm install
    npm test
    export MDE_MCP_ROOT=/absolute/path/to/disposable/project
    export MDE_MCP_KEY="$(openssl rand -hex 32)"
    export MDE_MCP_EXPIRES="$(date -u -d '+1 hour' +%FT%TZ)"
    export MDE_MCP_PERMISSIONS=read,write,execute
    export MDE_MCP_ALLOW_TRUSTED_LOCAL_TEST=yes
    npm start

Connect a compatible local Streamable HTTP MCP client to http://127.0.0.1:3092/mcp using the Authorization: Bearer header. Configure the key in the client securely. The root must already exist and contain bootstrap.md. Start with bootstrap, then read/list/search, write, run and run_status. Search returns a job ID, just like run. Stop the prototype to revoke the key and cancel jobs. Expired keys reject new calls; active jobs are bounded by the timeout. The command runner supports MDE, Node, npm, npx, git, rg and grep when installed. Playwright runs as a project test script; not a separate browser tool. Deployment is not yet implemented.

The dependency-free core test suite ran locally on Node 22.16.0, with seven tests passing; this does not validate the required Node 24 deployment, SDK transport, real MDE CLI, Playwright or remote client. Installation of SDK dependencies was blocked by network/DNS restrictions in the test environment. The prototype has no full Workbench UI, OS isolation, persistent job log, production revocation service, project/Goal key registry, or screenshot transport. File path checks and a program allowlist do not prevent arbitrary code executed by node/npm from accessing the host; only use trusted code until isolation is implemented.
