---
type: design
title: Hosted Workbench — project-specific access
status: implementation under review (2026-12-11)
---

# Hosted Workbench access

## Decision

One hosted Workbench serves multiple independent project folders under an operator-defined workspace root. Each project has its own high-entropy human access key. Entering a key selects and authorizes exactly that folder, not the parent root or siblings. To switch projects, sign out or visit /auth/login and enter the other project's key. Desktop local operation remains unchanged. MCP credentials are separate and must never authorize the browser session.

## Operator workflow

Initialize a project locally with the CLI. For example:

    mde workbench-key ~/projects/test-app --root ~/projects
    mde workbench-key ~/projects/insurance --root ~/projects
    export MDE_WORKBENCH_PUBLIC_ORIGIN=https://wb.omnibuilder.com
    mde workbench --root ~/projects --secure --host 127.0.0.1 --port 3091

The operator generates or rotates one key per existing project, shown once in an interactive terminal. Store the key securely; never put it in a URL, chat, repository or server logs. The registry defaults to ~/.mde/workbench-keys.json (override MDE_WORKBENCH_KEYS_FILE); only project manifest paths and SHA-256 digests are persisted, mode 0600, outside the workspace. Start/restart the secure service after adding or rotating a key. Restart invalidates all browser sessions and loads the new registry. Serialize operator key changes. No global key or missing-key fallback in secure mode. Persistent individual session revocation and key expiry are not implemented; browser sessions expire after 24 hours.

## Login and scope

The server checks the key, issues an opaque random HttpOnly/Secure/SameSite=Strict session cookie, and directs the browser to the authorized project. The session selects the canonical manifest, independent of the project routing cookie. Every project resolution and rendered-page request must apply that exact folder boundary. The picker lists only the authenticated project; arbitrary open, new, clone, folder browsing and global settings changes are operator-only. Key generation and project creation are CLI-only in this first implementation. Wrong keys are rate limited. Login/logout and writes are same-origin only.

## Deployment and acceptance

Use a dedicated HTTPS origin and loopback listener. Do not publish the Workbench or MCP ports. Keep the Nginx gateway blocked until end-to-end acceptance. Test unauthenticated routes, both projects' keys, cross-project API/raw/view and registered IDs, tampered routing cookies, wrong keys, logout, session expiry, rotation, symlink aliases, picker restrictions, normal workbench functions and HTTPS browser behavior. A root/key gate is not an OS sandbox: project manifests, linked resources, runtime scripts, Git and AI Assist may access other files. Production requires OS isolation of projects/credentials, audit of all file and command paths, session/stream lifecycle enforcement, and full browser/proxy tests. Sandboxed preview iframe compatibility remains to verify. Do not claim hostile cross-project filesystem isolation on the basis of routing checks.

## Review implementation

The branch implements per-project key generation/rotation, hashed registry, project-bound browser sessions and per-request scope checking in main.ts and the rendered-page route. It replaces the earlier root-wide human key. The new project-keys.test.mjs covers key storage, two independent sessions, folder authorization and alias rejection using a stub HTTP handler; the existing hosted-auth tests now check session binding. The full Workbench integration, Node 24 typecheck/build, production isolation and security acceptance have not yet been run for this revision.
