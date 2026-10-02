---
type: feature
id: captured-command-output
title: Captured command output
origin: mde
impacts:
  - testing
default: n/a
---

# Captured command output

## Purpose

Executable checks leave captured output as evidence artifacts — a prose "passed" line is not
sufficient. Trust concrete artifacts over asserted claims.

## Applicability

Applies to required verification for the scope. Strategy sets rigor and gate policy; Design resolves the test realization and tooling.

## Impact on testing

For each executable check run, save real stdout/stderr under `work/current/verification/logs/`: install →
`install.log`, build → `build.log`, typecheck → `typecheck.log`, tests → `test.log` (+ a
machine-readable report), coverage → `reports/evidence/coverage/`, migrations/seeds → `migrate.log` /
`seed.log`. `work/current/verification/verification.md` references these files (path + headline result). A check claimed
`passed` with **no captured artifact** does not satisfy the gate — capture it or record it
deferred with the reason.

**Logs must be UTF-8, no BOM.** A captured log is evidence a human and the verifier read, so
it must be plain readable text. On Windows a bare PowerShell redirect (`cmd > build.log`) or
`Out-File` writes **UTF-16 with a BOM** — which opens as binary/garbage in an editor and breaks
line-based tooling. Capture as UTF-8 explicitly: pipe through `| Out-File -Encoding utf8`
(or `Set-Content -Encoding utf8`), or redirect from a shell that defaults to UTF-8 (`bash`,
`node`), or have the runner write the file itself. A log that is UTF-16/BOM-encoded is a defect
even when its content is correct — rewrite it as UTF-8.

**Every test suite that drives the running server must capture the server's own log as
evidence, not only the test runner's own output.** The runner's stdout (`test.log`) proves the
suite ran and its assertions passed; it does **not** prove the server-side code path actually
executed — only the app's own log does (see [logging](../server/logging.md)'s boundary log point, and
`required-operation-ui-coverage`'s per-operation log corroboration). This applies to **every**
suite that drives the real app — API, UI/E2E, and business-rules (a pure in-process unit suite
has no server to log). Each such suite sets `LOG_PATH` (`.env`, per [env-contract](../server/env-contract.md)) to a
suite-specific file, conventionally next to that suite's own report —
`reports/evidence/tests-{api,ui,business-rules}/run.log`. A suite that runs but captures no server log at
its `LOG_PATH` leaves its "passed" claim unverified against real server activity.

## Checks

- For every executable check claimed `passed` (install/build/typecheck/tests/coverage/migrate/
  seed), is its captured output saved under `work/current/verification/logs/` or `reports/evidence/coverage/` and
  referenced from `work/current/verification/verification.md`?
  · evidence: `work/current/verification/logs/*` + `work/current/verification/verification.md` references
  · when: requires-environment
