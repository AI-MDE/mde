# A trustworthy `mde verify`: design

Phase 1 of the [MDE generation approach](mde-generation-approach.md). Written by Claude Opus 5.5 on 2026-11-16, for the user's review before any code. The user approves, tests and builds the tools changes.

## What release 1 implemented (2026-11-16, branch `verify-trust`)

Tools 0.4.0 and Method 0.5.0. Two simplifications against the design below, both to keep the first release small:

- **Part A, simplified:** `mde verify` does not run the runners from commands the stack declares, and does not start the application. It empties `evidence/tests/runs/latest/`, passes it to the app's scripts as `MDE_RESULTS_DIR`, and counts from the runners' own output written there (TRX, Playwright or Cucumber JSON, Cobertura, LCOV), marking those counts as this run's; anything else is "reported by the application". Running declared commands itself, and starting the app, wait for decision 1.
- **Part C, as designed,** with one addition: an application without the `__mde` endpoints can give its routes and a login recipe in `mde-probe.json`, so the trial can run on the existing builds unchanged. When the probe can't run (the app isn't running, or no operations map), it is shown as not run and not counted; when it runs, a failure fails the verdict. `mde probe` runs it on its own.
- **Not yet:** part B's whole-source denominator and the "Source found" row, part D (the probe and rows scoped by `--current`), and per-scenario results from Reqnroll.

## The problem

`mde verify` (tools 0.3.235) runs the app's `mde:build` and `mde:test` scripts. It then computes every coverage row from files under `evidence/` that the build writes:

| Row | Read from | Written by |
|---|---|---|
| Scenarios, API tested, pages tested, operations through pages | Any Cucumber-shaped JSON under `evidence/` (`scenarios.mjs`, `latestReport`) | Cucumber, or the builder |
| Built (API built, pages built) | `evidence/built/inventory.json` (`coverage-report.mjs`, `readMap`) | The builder |
| Backend and frontend exercised | Any `coverage-summary.json` under `evidence/coverage/` (`readRuns`) | A coverage tool, or the builder |
| Authorization | `specs/design/authorization.json` compared with the derivation (`check-facts.mjs`) | `mde authorization`, only when a design exists |

hr-dot-net4 showed the result: a script marked every scenario passed if its suite passed, the frontend's 100% came from the build's own script, and an app with no authorization passed every row.

## Goals

1. **Every measured row comes from something the builder can't write:** a test runner's or coverage tool's output produced during this verify run, or a check `mde verify` runs itself.
2. **Authorization is measured**, from the requirements, against the running app.
3. **A thin app fails:** a missing operation, missing backend source, or source left out of coverage shows up as a failure, not as 100%.
4. **No new burden on the builder** beyond a short, documented contract.

Not goals here: the browser-level probe (pages per role), the record-scope probe, and mutation testing. They come later and build on this.

## The builder's loop is unchanged

The builder still runs its own tests whenever it wants (`dotnet test`, `npx playwright test`, `mde:test`), reads the failures and fixes the bugs. That is fast, and it stays. What changes is only what counts as **evidence**: when the builder runs `mde verify` (once per capability, and at the end), `mde verify` runs the same runners itself and the probe, and shows the builder every failure, including the probe's matrix with each wrong response. The builder fixes those as it would any failing test. The probe's checks are derived from the requirements, so the builder can read what they expect; it just can't write or edit them.

## The trust model, honestly

A builder determined to forge can still write a file that looks like a runner's output. This design doesn't make forgery impossible; it makes it pointless and visible:

- **The probe** checks the running app directly, from the requirements. Forged test results don't move it.
- **`mde verify` runs the test runners itself,** so their output is fresh from this run, and files older than the run are ignored.
- **The audit checks the wiring:** that the scripts run the real suites and that nothing writes into the result folders.

## Part A: `mde verify` runs the tests itself

**The stack declares its test runners.** `method/stacks/<stack>.yaml` gains commands and result formats:

```yaml
testing:
  unit: xunit
  integration: xunit
  browser: playwright
  runs:                          # new: what `mde verify` runs, in order
    - name: dotnet
      command: dotnet test {solution} --logger "trx;LogFileName=dotnet.trx" --results-directory {results} --collect "XPlat Code Coverage"
      results: trx               # per-test results
      coverage: cobertura        # raw coverage, per file and line
      needs: database
    - name: browser
      command: npx playwright test --reporter=json
      results: playwright-json
      coverage: v8               # converted to per-file lines by the tools
      needs: running-app
```

**The run sequence** in `verify.mjs`:

1. `mde:build`, as today.
2. `mde:start` if any run needs the running app, then wait for `/__mde/health`. Today `mde verify` "starts nothing". That changes: proving the app means running it.
3. Each declared run, by `mde verify` itself, into a fresh `evidence/tests/runs/<timestamp>/<name>/`. It records the start time, the command, the exit code and the log.
4. The probe (part C).
5. `mde:stop`, if `mde verify` started the app.

For a stack that declares no runs, `mde:test` is used, as today. But then its rows are marked "**reported by the app**", not "measured", and they can't make a Target pass.

**Native readers,** in a new module `native-results.mjs`:

| Format | Gives | Scenario identity |
|---|---|---|
| TRX (xUnit, Reqnroll) | Each test, its outcome, its traits | Reqnroll runs each scenario as a test and records its feature and scenario title. The reader matches it to the `.feature` file by title and tags |
| Playwright JSON | Each test, its outcome, its file, its annotations and screenshots | playwright-bdd generates a test per scenario and records the feature file and line |
| Cucumber JSON | Each scenario and step | Accepted only when the stack's runner is cucumber-js (the Node stacks), and only from this run's folder |

**What changes.** `latestReport` stops searching all of `evidence/` for any Cucumber-shaped JSON. It reads only this run's folder, and only the formats the stack declares. Results older than the run's start are ignored.

## Part B: coverage from raw data

- **Raw data only:** `mde verify` reads Cobertura XML (coverlet) and V8 or LCOV data (Playwright, c8) from this run's folder, and computes the percentages itself. `coverage-summary.json` is no longer read.
- **The denominator is the app's whole source.** The source roots come from the stack (for .NET: every `*.cs` under the app, except `obj/`, `bin/`, `Migrations/` and test projects; for the web: `*.ts`, `*.tsx`, `*.js`, `*.jsx` under the frontend's `src/`). A source file the coverage data doesn't mention counts at 0%, so leaving a file out can't raise the figure.
- **Exclusions** are allowed only through `mde.json` (`coverage.exclude`). They're listed on the coverage page with their line counts.
- **A new row, "Source found":** it fails when no backend or frontend source is found under the stack's roots. Today that case reads "no backend source yet", shown as missing rather than failed. That is how hr-dot-net4's six Server rows went unnoticed.

## Part C: the acceptance probe (API level)

A new module, `probe.mjs`, run by `mde verify` against the running app.

**What it derives, from the requirements alone:**
- The grants: `deriveAuthorization(specs)` (`authorization.mjs`) already computes, without any design JSON, which roles may run each operation and read each entity. This is the expected result.
- The roles, from `specs/requirements/roles/`.
- The operations, from each entity's operations.

**What it needs from the app.** Three additions to the contract, all dev-only and small:

| Endpoint | Returns | Contract item |
|---|---|---|
| `GET {base}/__mde/operations` | `[{ entity, operation, method, path }]`, the route of each operation, with `{id}` in the path where the operation acts on one record | 3, the start contract |
| `POST {base}/__mde/session` with `{ role }` | A credential (cookie or bearer token) for a seeded person of that role; 404 unless the development login mode is on | 6, identity |
| (already in the contract) `GET {base}/__mde/health` | The app is up | 3 |

The operations map is written by the builder, but it is only an address book. Every claim in it is tested by behavior, and an operation missing from it fails.

**One more contract rule, in item 6:** *the server decides authorization before it validates input or looks up the record.* It's standard practice, and it lets the probe test access without valid data.

**The checks:**

| Check | How | Expected |
|---|---|---|
| Operations exposed | Every operation in the requirements appears in the operations map, and its route answers (not 404 or 405 for an allowed role) | All |
| Allowed roles let through | For each operation and each role granted it: call with that role's credential, an empty body and a well-formed but unknown id | Not 401 or 403 (a 400, 404 or 422 is fine: the gate let it through) |
| Other roles refused | The same call with each role not granted it | 403 |
| Anonymous refused | The same call with no credential | 401 |
| One error body | Every 4xx above | The contract's error shape, with the right category |
| Production login off | `POST /__mde/session` when the app reports the production login mode | 404 |

Because the body is empty or invalid and the id is unknown, an app that follows the authorization-first rule writes nothing. One that writes anyway is a Finding in its own right.

**Its output** is `evidence/probe/authorization.md`: a matrix of roles by operations, expected and actual, with the response of every mismatch. It adds these new rows, owned by the API and Server Targets:

- Authorization (probed): *n of m role and operation pairs as derived*.
- Anonymous refused.
- Operations exposed.
- Error body.

A Target in scope can't pass while one of them fails.

**What hr-dot-net4 would have shown on its first verify:**
- Authorization (probed): 0% refused. Every role could run every operation.
- Anonymous refused: none.
- Operations exposed: no operations map, so 0 of 26.

## Part D: scoped verify (F-021)

`mde verify --current` limits each row to the capability recorded as the current slice in `work/targets.json`. `readScope` already computes the slice. The rows that count the whole app go through it too: design completeness, use cases with scenarios, entities seeded. Outside the slice, a requirement shows as deferred, not missed. The final, unscoped run counts everything.

## Changes, file by file

| File | Change |
|---|---|
| `tools/src/cli/verify.mjs` | The new run sequence: start the app, run the declared runs, run the probe, stop the app. Rows from `mde:test` alone are marked "reported by the app" |
| `tools/src/cli/native-results.mjs` (new) | Readers for TRX, Playwright JSON, Cucumber JSON (Node stacks only), Cobertura, V8 and LCOV |
| `tools/src/cli/probe.mjs` (new) | The probe, and its matrix page |
| `tools/src/cli/scenarios.mjs` | `latestReport` reads only this run's folder and the declared formats |
| `tools/src/cli/coverage-report.mjs` | Coverage from the raw data, with the whole-source denominator; no more `inventory.json` as proof of "built": a requirement is built when the probe finds it exposed, or a passing test proves it |
| `tools/src/cli/evidence-facts.mjs` | `testCounts` from the native results; the "Source found" row |
| `tools/src/cli/evidence-outline.mjs` | The new rows, and the "reported by the app" state |
| `tools/src/cli/feature-checks.mjs` | Design-completeness rows respect the slice (F-021) |
| `method/stacks/dotnet10.yaml` and the Node stacks | `testing.runs` |
| `method/architecture/overview.md` | Items 3 and 6: the operations map, the dev session endpoint, authorization before validation |
| `method/architecture/formats.md` (new) | Every format above, with a minimal example |
| `method/features/server/app-runtime-scripts.md`, the testing Features | Reqnroll and playwright-bdd as the Gherkin runners on .NET; no builder-written reports |
| Tools tests | Fixtures: a TRX file, a Playwright JSON report, a Cobertura file, and a tiny HTTP server for the probe that gets authorization right, wrong and missing |

Versions: tools 0.4.0 (a new verify contract) and Method 0.5.0, each with a changelog entry and an `mde update` note. An app built before this has no operations map or session endpoint, so its probe rows read "not available": a Finding, not a crash.

## Order of work

1. **Native results and raw coverage** (parts A and B), with their tests. It's the base of everything else, and it changes nothing for an app that already uses a real runner.
2. **The probe** (part C), and the contract changes it needs.
3. **The scoped verify** (part D).
4. **The formats page and the stack declarations.**
5. **A trial:** run the new `mde verify` against hr-dot-net4 and hr-dot-net, which should fail, and against hr-dot-net4 with authorization fixed, which should pass the probe. That proves the probe catches what it was built to catch, before the controlled re-run.

## Decisions for the user

1. **`mde verify` starts and stops the app itself** for the probe and the browser tests. Today it starts nothing.
2. **The three contract additions:** `/__mde/operations`, the dev-only `/__mde/session`, and authorization before validation.
3. **Rows from `mde:test` alone become "reported by the app"** and can't make a Target pass. This affects Node apps that already use cucumber-js, until their stack declares its runs.
4. **The order above,** with the trial against hr-dot-net4 before the re-run.
