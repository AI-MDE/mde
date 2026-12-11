---
type: design
title: Hosted Workbench — root-scoped access
status: decided (direction 2026-12-11); implementation under review
---

# Hosted Workbench access

## Decision

One hosted Workbench instance has one configured filesystem root, one HTTPS URL, and one human access key. The owner logs in once and can browse, open and create projects under that root. No separate human login per project. Desktop mode retains ordinary OS-authorized local folder access. The Workbench remains installed and available; the earlier no-Workbench proposal is withdrawn.

An external AI agent receives a distinct MCP credential scoped to its selected project and Goal, not the whole Workbench root. A human credential must never authorize MCP or vice versa. Multiple customers/teams use separately isolated Workbench processes with different roots, URLs and keys.

## CLI and operation

```sh
mde workbench --root /home/mde/apps --secure
```

Reuse the existing accessRoot configuration and project picker. --root overrides accessRoot. Secure mode requires an existing root and a loopback listener behind an operator-configured HTTPS reverse proxy on a dedicated origin. No public port, no site preset, no fallback to unrestricted browsing. The operator supplies MDE_WORKBENCH_PUBLIC_ORIGIN (the HTTPS origin) and optionally MDE_WORKBENCH_KEY from a protected secret store; if absent, a terminal startup generates and displays a high-entropy key once. Non-interactive startup without a configured key fails closed. Never put the key in URLs, project configuration, chat or repository. A supplied key permits unattended restart; generated keys rotate on restart. The initial implementation uses in-memory browser sessions and restart-based rotation; persistent key registry and UI-driven revocation remain future work.

The login page takes the key, exchanges it for a random, short-lived session in a Secure, HttpOnly, SameSite=Strict cookie, and redirects to the picker. The session belongs to this Workbench instance/root. Logout destroys the session. All HTTP routes, including picker, setup wizard, API, AI Assist, live streams, static project files and rendered pages, must be gated before dispatch. Browser authentication is distinct from development Set User/role headers. Protect against CSRF and guessing, do not cache authenticated responses. Use no global credentials in the project. Existing project-selector cookies are routing hints only.

## Root boundary

- Canonicalize configured root and each requested folder (including the nearest existing ancestor for a new folder). Reject paths, symlinks, registered IDs, cookies and aliases that resolve outside the root. Reject any folder allowlist entry outside the root. A root-scoped picker lists only allowed projects; the folder browser cannot navigate above the root.
- Enforce the same restriction on direct rendered-page URLs, raw content and every project route. Do not allow arbitrary outside projects by altering folder tokens.
- A root allowlist is not an OS sandbox. Project manifests, linked resources, runtime scripts, git commands, AI Assist and generated code may access files through other mechanisms. Before remote deployment, run the hosted Workbench and app execution in appropriate OS isolation under an unprivileged account, with only the intended workspace and required read-only tooling accessible; do not mount credentials or host admin interfaces. Separate the MCP management plane and its project workers. Audit every project file and command path before claiming that files outside the root are inaccessible. Do not expose the review prototype to the Internet before acceptance.
- Public read-only deployments are separate from secure hosted mode. Do not serve the same private root through another unauthenticated service.

## Acceptance

Unauthenticated browser and direct API/raw/view/picker requests denied; valid key allows multiple allowed projects without repeated login; wrong key rejected and rate limited; logout and expired sessions denied; a second browser/root/agent key cannot use the first session; paths through symlinks/IDs/cookies and rendered URLs outside root denied; new projects only inside root; desktop mode unchanged. Exercise browser login, project switching, wizard, SSE, preview iframes, AI Assist, file edit, runtime and app launch behind HTTPS. Verify OS-level isolation against malicious project configurations and code. No production release until these checks pass.

## Review implementation results

The CLI flags, canonical root boundary, login middleware, session cookies, project picker sign-out, and authentication before the normal and wizard HTTP dispatch are implemented on the review branch. Hosted mode disables GitHub cloning for now. The filesystem root itself is rejected as a hosted workspace. Two dependency-free tests in `tools/src/workbench/test/hosted-access.test.mjs` passed locally on Node 22.16.0: canonical path containment (including symlink and broken-link cases), and HTTP authentication (including direct-route denial, wrong key, origin checks, session expiry, logout and rate limiting). The HTTP test uses a stub project handler, not the full Workbench. Full Node 24 build, browser/proxy integration, preview iframe compatibility, long-lived stream revocation, OS isolation and the complete route/file/command audit remain unverified. Do not expose this preview remotely until the security acceptance criteria pass.
