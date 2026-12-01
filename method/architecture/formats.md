---
type: architecture
---

# What MDE's tools read

The exact formats `mde verify` and the acceptance probe read from an application, with a minimal example of each. The [MDE application contract](overview.md) says what must hold; this page says where and in what shape, so no agent has to read the tools' source to find out.

## Where the scripts are

The `mde:*` scripts are in the project-root `package.json`. Forwarding to a script in `app/` is fine:

```json
{ "scripts": { "mde:build": "npm --prefix app run mde:build", "mde:test": "npm --prefix app run mde:test" } }
```

## The test runners' own output: `MDE_RESULTS_DIR`

`mde verify` empties a folder, `evidence/tests/runs/latest/`, and passes its path to the scripts as the environment variable `MDE_RESULTS_DIR`. The test runners and coverage tools write their **own** output there, during this run. `mde verify` counts from that output. A result the application writes in its own format, or anywhere else, is shown as *reported by the application*.

| Put in `$MDE_RESULTS_DIR` | Written by | For |
|---|---|---|
| `backend/*.trx` | `dotnet test --logger "trx;LogFileName=unit.trx" --results-directory "$MDE_RESULTS_DIR/backend"` | Tests run, passed, failed |
| `backend/**/coverage.cobertura.xml` | `--collect "XPlat Code Coverage"` (coverlet) on the same command | Backend line and branch coverage |
| `frontend/lcov.info` | c8, Istanbul, or Playwright's V8 coverage converted to LCOV | Frontend line and branch coverage |
| `<suite>.json` (Playwright) | `npx playwright test --reporter=json` with `PLAYWRIGHT_JSON_OUTPUT_NAME="$MDE_RESULTS_DIR/e2e.json"` | Browser tests run, passed, failed |
| `<suite>.json` (Cucumber) | cucumber-js `--format json:"$MDE_RESULTS_DIR/scenarios.json"` | Each Gherkin scenario's result |

- **The coverage folders are named `backend` and `frontend`:** those names are what the Evidence's "Backend exercised" and "Frontend exercised" rows read.
- **Nothing else writes into this folder.** No script of the application's may write, copy, edit or summarize a file there. The audit checks it.
- **A scenario's result comes from the runner that ran it.** On Node, cucumber-js. On .NET, Reqnroll runs the `.feature` files as xUnit tests, so its scenarios appear in the TRX; reading each scenario's result from it is not yet supported, and until it is, `mde verify` shows Reqnroll scenarios by their suite's result only.

## The acceptance probe

`mde verify` (and `mde probe`) checks the running application against its requirements from outside: every operation the use cases invoke is exposed; each role is let through or refused (403) as the use cases grant; an anonymous caller is refused (401); every 4xx answer has one error body. What it expects comes from the requirements, never from the application. It starts nothing: the application must be running, as for any test that drives it.

**Where it calls.** `MDE_PROBE_URL` in the root `.env` if set, else `http://localhost:{API_PORT}{BASE_PATH}{API_BASE}`, for example `http://localhost:3000/hr/api`.

**What the application provides,** in development only:

```http
GET {api}/__mde/operations
→ 200 [ { "entity": "Employee", "operation": "create", "method": "POST", "path": "/employees" },
        { "entity": "Employee", "operation": "update", "method": "PUT",  "path": "/employees/{id}" } ]

POST {api}/__mde/session   { "role": "hrAdministrator" }
→ 200 { "token": "<a bearer token>" }    or a Set-Cookie holding the session
```

- **Every operation** the requirements name has its entry, `read` included. The entity and operation are as the requirements name them (case and punctuation are ignored). A path's `{…}` stands for a record id.
- **The role** is its id as the requirements give it: the role spec's `id`, else its file name in camelCase (`hr-administrator.md` → `hrAdministrator`).
- **The session** signs in a seeded person of that role. The endpoint answers 404 unless the development login mode is on.

**Authorization comes first.** The server decides whether the caller may run the operation before it validates the input or looks the record up. The probe relies on this: it calls with an empty body and an unknown id, so a role that is let through gets a 400, 404 or 422 and nothing is written, and a role that is refused gets 403.

**An application from before these endpoints** can give the same to the probe in `mde-probe.json`, at the project root:

```json
{
  "operations": [ { "entity": "Employee", "operation": "create", "method": "POST", "path": "/employees" } ],
  "session": { "method": "POST", "path": "/auth/login",
               "body": { "email": "{user}", "password": "demo" },
               "users": { "hrAdministrator": "admin@example.com" },
               "token": "token" }
}
```

`{user}` is replaced by the role's user, `{role}` by the role's id, and `token` is the field of the answer holding the bearer token (a dotted path, such as `data.token`). Without a token, a Set-Cookie is used.

The probe's report is `evidence/probe/authorization.md`: a table of operations by roles, expected and received.

## The error body

Every 4xx answer is JSON of one shape, with the same top-level keys, whatever the cause. For example:

```json
{ "error": { "category": "business-rule", "rule": "single-responsible", "message": "A task has one responsible person." } }
```

The categories are `invalid-input`, `not-signed-in`, `not-permitted`, `not-found`, `stale-version` and `business-rule`. A business-rule refusal names the rule's id in `error.rule` ([business-rule responses](../features/api/business-rule-responses.md)).
