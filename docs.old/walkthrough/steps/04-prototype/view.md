## Objective

Produce full application UI prototype without generating full logic

## Background


## User Input / AI Command

```input
mde go
```
```text
mde go ✓ — plan 003-prototype-full-app → executed
A runnable full-app prototype, built and verified in-environment. 61 artifacts (54 planned + 7 supporting helpers), committed in 03d057c + evidence in 2689d8a.

Built
Group	What
Scaffold	Node stack — package.json (root operations), tsconfig, server (/health + annotations), Vite/React shell
Data pipeline	gen-seed → 0001_hr_seed.sql (32 emp / 32 proj / 36 asg / 32 rev, governed values from the model) → one transform.mjs → fake-API server (session writes)
Resolver	capability-aware — fake API until a real /api/<cap> exists, no hard-coded URLs
9 live pages	all plan-002 specs realized + app shell, routing, shared UI
Facets	role switcher (generated from 5 roles), annotations (copied library, on the real server), guided workflows (derived from workflow.md)
Enforcer	soft policy.ts from the capability access policies
Tests + docs	5 Gherkin features + steps, 2 unit suites, walkthrough + bring-up + design notes
Verification — everything ran and passed (evidence.md)
As a capable agent I installed Playwright Chromium during go (repair-before-defer) and ran the full suite:

Check	Result
install · typecheck · vite build	✅ (54 modules)
unit + coverage	✅ 10/10, 92.7% (≥75%)
E2E (Gherkin)	✅ 8 scenarios / 42 steps
screenshots	✅ 8 (one per scenario)
static: undeclared imports · data-source switch · facets	✅ 0 undeclared; correct; present
Logs + coverage report + screenshots are committed under the plan's evidence/ (I had to fix .gitignore so *.log/coverage/ didn't swallow them — Testing target requires them tracked).

Repairs within scope: added an ambient .d.mts for the vendored JS router; fixed 2 E2E tests (HR's soft nav legitimately hides Projects → smoke acts as Executive; rating test clears the select to hit the empty-rating path).

Flags
verification-debt: open — exactly one owed check: the persistence real-schema integration test (real migrations + repository round-trip), explicitly deferred to the implementation plan (D7 / spec 1.11). Not a silent skip, not a faked DB. (This gates mde release unless accepted.)
pending-actions: open — D5/D6 defaults; Deferred 1.11/1.12.

```
## Feedback: 

=== "Produced Artifacts"

$show path src/web/src

=== "Plan Artifacts"

$show path plans/003-prototype-full-app
