# Remote MDE installation and operations (review branch)

This runbook consolidates the Lightsail Linux, Workbench and MCP setup. It is a review/development deployment, not an approved public production service.

| Service | HTTPS origin | Loopback port |
|---|---|---|
| Workbench | dedicated Workbench hostname | 3091 |
| MCP | dedicated MCP hostname, /mcp | 3093 |
| Project runtime | private project-specific endpoint | 3092 by default |

Set WB_HOST and MCP_HOST to your own DNS names (in this deployment: wb.omnibuilder.com and mcp.omnibuilder.com). Use your Lightsail static public IP for both A records. Do not commit access keys, public client allowlist IPs, or infrastructure secrets. The existing Nginx sites must not be modified. AWS firewall: HTTPS 443 and HTTP 80 for the certificate challenge; restrict SSH 22 to authorized administrators. Do not open 3091–3093 externally.

## 1. Source installation and updates

Ubuntu, Node 24+, npm, PM2, Git, ripgrep and Nginx. Use the existing unprivileged Linux login for the review environment; production requires separate OS-isolated worker identities.

Install missing tools only; do not replace a functioning Nginx with Apache. If Apache was installed accidentally and is conflicting with Nginx, disable it only after confirming it is not needed.

    sudo apt install -y git ripgrep nginx certbot python3-certbot-nginx
    node --version
    npm --version
    npm install -g pm2

For a fresh source installation, authenticate to GitHub appropriately (MDEX may require repository access); never include tokens in clone URLs.

    mkdir -p ~/mde-platform
    cd ~/mde-platform
    git clone https://github.com/AI-MDE/mdex.git
    git clone --branch mcp-remote-engineering https://github.com/AI-MDE/mde.git
    cd mdex
    npm install
    npm run build
    cd ../mde/tools
    npm install
    npm run build
    npm install -g .
    mde --version

For an existing installation, skip cloning and MDEX setup unless its dependencies changed:

    cd ~/mde-platform/mde
    git pull --ff-only origin mcp-remote-engineering
    cd tools
    npm run build
    npm install -g .
    mde --version

Run Workbench security tests before starting a revised build:

    node --test src/workbench/test/hosted-access.test.mjs src/workbench/test/project-keys.test.mjs src/workbench/test/project-access-integration.test.js

Expected: all tests pass. Do not treat an expected result as observed evidence.

## 2. Create and authorize project folders

    mkdir -p ~/projects
    cd ~/projects
    mde init test-app --non-interactive
    mde workbench-key ~/projects/test-app --root ~/projects

For an already existing project, skip init. A valid project folder contains mde.json. The key command creates or rotates the key for exactly that project; save the value securely when displayed. It is not a key for the whole workspace. The hashed registry defaults to ~/.mde/workbench-keys.json outside ~/projects.

Additional projects:

    cd ~/projects
    mde init hr --non-interactive
    mde workbench-key ~/projects/hr --root ~/projects

The same Workbench URL serves both projects. On /auth/login, enter the key for the desired project. One active project per browser session. Restart secure Workbench after adding/rotating keys; restart invalidates existing sessions. Do not delete the registry.

## 3. Start Workbench using PM2

Stop the old unsecured Workbench if it exists before binding the same port. For the initial secure service:

    pm2 stop mde-workbench
    export MDE_WORKBENCH_PUBLIC_ORIGIN=https://wb.omnibuilder.com
    pm2 start "$(which mde)" --name mde-secure -- workbench --root ~/projects --secure --host 127.0.0.1 --port 3091

For an existing mde-secure process, use pm2 restart mde-secure instead of starting a duplicate. Do not put private keys in PM2 environment variables. The Workbench loads its hashed registry at startup.

    pm2 status
    curl -i http://127.0.0.1:3091/api/version
    curl -i http://127.0.0.1:3091/
    curl -i http://127.0.0.1:3091/auth/login

Expected respectively: 401, 303 redirect to /auth/login, 200 login HTML.

Optional authenticated loopback smoke test using a private key file, not a key pasted into the shell command. Store only the key in ~/.mde/test-app.key using a local editor, with permissions 0600. Do not disclose the file or session cookie.

    umask 077
    chmod 700 ~/.mde
    touch ~/.mde/test-app.key
    chmod 600 ~/.mde/test-app.key
    nano ~/.mde/test-app.key

    jar="$(mktemp "$HOME/.mde/wb-session.XXXXXX")"
    tr -d '\r\n' < ~/.mde/test-app.key | curl -s -o /dev/null -w "%{http_code}\n" \
      -c "$jar" -H "Origin: https://wb.omnibuilder.com" \
      --data-urlencode "key@-" http://127.0.0.1:3091/auth/login

    curl -s -b "$jar" http://127.0.0.1:3091/api/version
    rm -f "$jar"

Expected: 303 and project version information. Avoid unnecessary plaintext key copies; remove the local test key file if it is no longer needed.

## 4. DNS, certificate, restricted Workbench browser access

Add A records wb and mcp to the DNS zone for omnibuilder.com, pointing to the instance static IPv4. Use DNS-only mode if behind a DNS proxy service. Verify:

    dig +short wb.omnibuilder.com
    dig +short mcp.omnibuilder.com

If a site has not been configured, create /etc/nginx/sites-available/wb.omnibuilder.com with a temporary HTTP server (server_name wb.omnibuilder.com; listen 80; location / { return 403; }). Enable it by linking to sites-enabled, only if no link already exists. Test and reload Nginx, then:

    sudo certbot --nginx -d wb.omnibuilder.com

For an existing working site, back up the configuration before editing it. Retain the existing certificate configuration. The review Workbench must remain IP-restricted. Example completed configuration (replace YOUR_TRUSTED_CLIENT_IP with a real authorized client IP before testing; use only loopback rules if not ready for browser testing):

```nginx
server {
    listen 80;
    server_name wb.omnibuilder.com;
    return 301 https://$host$request_uri;
}
server {
    listen 443 ssl;
    server_name wb.omnibuilder.com;
    ssl_certificate /etc/letsencrypt/live/wb.omnibuilder.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/wb.omnibuilder.com/privkey.pem;

    access_log /var/log/nginx/wb-access.log;
    error_log /var/log/nginx/wb-error.log;

    location / {
        allow 127.0.0.1;
        allow ::1;
        allow YOUR_TRUSTED_CLIENT_IP;
        deny all;

        proxy_pass http://127.0.0.1:3091;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_read_timeout 3600s;
    }
}
```

Check actual Certbot certificate paths and preserve any Certbot-generated TLS options. Apply only when configuration validates:

    sudo nginx -t && sudo systemctl reload nginx
    curl -i --resolve wb.omnibuilder.com:443:127.0.0.1 https://wb.omnibuilder.com/

Expect 303 to login; unauthorized clients outside the allowlist receive 403. Open https://wb.omnibuilder.com from the authorized browser and enter the desired project's key. If a trusted browser receives 403, inspect the dedicated logs:

    sudo tail -n 20 /var/log/nginx/wb-error.log
    sudo tail -n 20 /var/log/nginx/wb-access.log

A changing client IP, VPN, private relay, or DNS proxy can cause the observed address to differ. Verify the actual source IP before altering the allowlist; never allow a shared proxy IP as a substitute for authenticating the client. Do not remove deny all. Check certificate renewal with sudo certbot renew --dry-run. PM2 persistence can be configured with pm2 startup (follow the command it prints) and pm2 save after verifying the secure process list; delete obsolete unsecured process definitions before saving.

## 5. MCP local test (not remote-ready)

MCP is currently a separate, single-project, trusted-local prototype. It has a distinct bearer key, explicit expiry, and permissions. The server currently lacks a multi-project key registry and production command isolation. Read-only mode does not constitute an OS sandbox. Use only a newly created disposable workspace, no host or cloud credentials, and do not expose the server via Nginx or tunnel.

    cd ~/mde-platform/mde/tools/mcp
    npm install
    npm test

Expected: seven passing core tests. SDK transport still needs a smoke test.

First ensure 3093 is free, and do not overwrite a live service key. Run in a separate terminal:

    ss -ltn 'sport = :3093'
    umask 077
    mkdir -p ~/.mde
    chmod 700 ~/.mde
    keyfile="$(mktemp "$HOME/.mde/mcp-test.XXXXXX.key")"
    openssl rand -hex 32 > "$keyfile"
    export MDE_MCP_ROOT="$(mktemp -d)"
    printf 'MDE MCP test project\n' > "$MDE_MCP_ROOT/bootstrap.md"
    export MDE_MCP_KEY="$(cat "$keyfile")"
    export MDE_MCP_PORT=3093
    export MDE_MCP_EXPIRES="$(date -u -d '+1 hour' +%FT%TZ)"
    export MDE_MCP_PERMISSIONS=read
    export MDE_MCP_ALLOW_TRUSTED_LOCAL_TEST=yes
    printf 'Test key file path: %s\n' "$keyfile"
    node server.mjs

Expected: local prototype listening on loopback port 3093. In a second server terminal set keyfile to the printed FILE PATH, not the secret. Use a header read from stdin to avoid putting the bearer key in curl arguments.

    keyfile=/path/printed/by/first/terminal
    mcp_call() {
      printf 'Authorization: Bearer %s\n' "$(cat "$keyfile")" | curl -sS -H @- \
        -H 'Content-Type: application/json' \
        -H 'Accept: application/json, text/event-stream' \
        -d "$1" http://127.0.0.1:3093/mcp
      echo
    }
    mcp_call '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"local-smoke-test","version":"1.0"}}}'
    mcp_call '{"jsonrpc":"2.0","method":"notifications/initialized"}'
    mcp_call '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
    mcp_call '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"bootstrap","arguments":{}}}'

Check responses for JSON-RPC errors, tool discovery and the disposable bootstrap text. The prototype uses stateless HTTP, so separate HTTP requests create separate SDK server instances; a real client handshake still needs validation. Stop with Ctrl+C after testing, unset MDE_MCP_KEY, and remove the disposable key file and test workspace when no longer needed. Do not save the prototype key into a PM2 dump. A permanent MCP launch/management command is not implemented.

## 6. Prepare MCP HTTPS endpoint, but keep it blocked

For a NEW site only, create /etc/nginx/sites-available/mcp.omnibuilder.com:

```nginx
server {
    listen 80;
    server_name mcp.omnibuilder.com;
    location / {
        return 403;
    }
}
```

    sudo ln -s /etc/nginx/sites-available/mcp.omnibuilder.com /etc/nginx/sites-enabled/
    sudo nginx -t && sudo systemctl reload nginx
    sudo certbot --nginx -d mcp.omnibuilder.com
    curl -I https://mcp.omnibuilder.com

If the site already exists, inspect rather than replace or create a duplicate link. Expected HTTPS response: 403. Do NOT configure a public proxy_pass to port 3093 yet.

## 7. Status and acceptance gates

Reported during the review deployment: Workbench build/typecheck succeeded, project-key login and restricted browser access worked, and all seven MCP core tests passed on the Linux server. The Workbench integration test initially had a wrong expected config filename; a test-only correction was committed. The corrected full test output was not supplied. The MCP HTTP smoke test output has not been supplied.

Outstanding: full Workbench security acceptance, project-specific OS isolation and audits of file/command paths; MCP transport with a real client; independent project/Goal credential registry and revocation; persistent audit; isolated execution; PM2/CLI service lifecycle; external MCP client authentication compatibility; browser integration/agent connection controls. Project key routing is not equivalent to hostile filesystem isolation.

Keep Workbench IP-restricted and MCP HTTPS blocked until the appropriate acceptance checks pass. This guide does not claim those gates are complete. See project-access.md and mcp-server.md under specs/design/workbench for the detailed designs.
