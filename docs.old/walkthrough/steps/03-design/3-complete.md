
## Objective

Complete (execute) the selection plan.

## Background

A plan await for your instruction before implementation.

## User Input / AI Command

```input
> mde go 

```

## Feedback

The tabs below show various feedback that you can view:

=== "AI Response"

```text
mde evaluate + mde go ✓ — plan 002-hr-system-design → executed
You authorized both together, so the re-evaluation (fingerprint 5ad7e5b/bd343e2) served as your review and the build proceeded without a pause. 25 design artifacts built on branch startup, committed in e9f812b.

Built (18 created · 7 modified)
Group	Artifacts
Stack & architecture	tech-stack.md, architecture.md, design-decisions.md (DD1–DD7)
Data model (Storage Views, in place)	employee, client, project, assignment, performance-review, performance-goal
Capability designs	employee-records, performance-management, project-assignment
UI	ui-catalog.md (9 pages) + 9 page specs
Diagrams	erd.md, navigation.md, architecture.md
Verification (evidence.md) — all pass
AC1–AC14 + RULE-CORE-002/004 + Design/Architecture/API/Persistence/Web-UI targets. Key automated results:

24/24 page-spec access-rule references resolve against the real access policies (no invented rules)
No design/entities/ layer — Storage Views filled in place (single-source rule)
ERD logically pure — entities + relationships, no attribute leaks
mergePolicy correct — all Design Specs user-owned, diagrams generated-guarded; I corrected the ui-catalog scaffold's stale generated-guarded stamp to user-owned per your 0dac0f9 artifact-model rule
No-ORM honored throughout: raw-SQL Storage Views (CHECK constraints, partial indexes, UUID keys), repository pattern in architecture
verification-debt: none · pending-actions: open (D5/D6 defaults applied; Deferred 1.10 prototype, 1.11 auth).

Consolidated manifest refreshed — 63 entries across plans 001+002, with the new provenance fields.

Your D4 change is fully reflected
All 9 page specs were authored (the added my-reviews + employee-allocation included) — no page-spec deferral.

Two non-blocking findings
F1 — the implementation plan owes the bootstrap scaffold + the runnable migrations & real-schema integration test (Persistence/Testing); recorded as a forward obligation, correctly out of this design plan's scope.
F2 — the performance-review rating CHECK uses the working 5-point scale (business BQ3); confirm with HR before the implementation migration.
Recommended next:

Implementation plan — scaffold the stack and build a capability end-to-end (API + raw-SQL repository + migrations + real-schema test), or
Prototype plan — live pages on the fake JSON API (Deferred 1.10), or
mde release to close version startup.
Which direction?
```
=== "Diagrams"

$show path docs/diagrams

=== "Web Page Mockups"

$show path "specs/application/design/ui/pages/mockups"

=== "VS Code"

![Workbench](../../assets/002%20erd.png)

=== "Workbench"

![VS Code](../../assets/vs%20-%20001%20questions.png)

=== "Plan Artifacts"

$show path plans/002-hr-system-design

=== "Specs changes"
$show diff "evaluate: 002-hr-system-design" "go: 002-hr-system-design — build HR application design" -- Specs


--- next step

What you do have
Each spec (employee-directory.md, etc.) fully describes its page — data shown/captured, actions, filters, validation, states, navigation, UI pattern (real ids like list-table, availability-cards), and a ## Live Page / Prototype Trace line naming the future file (e.g. src/web/src/pages/employee-directory.tsx) — plus the navigation diagram showing how they connect.

If you want actual pages
There are two legitimate next steps — they're different things:

Option	What it builds	When
Prototype plan	Live src/web pages rendered against the fake JSON API (model-derived data, ≥30 records, working filters/nav) — reviewable UI before any backend	Good for seeing/validating the UI early
Implementation plan	Full scaffold + real Express API + Postgres + the pages on the real /api/<cap>, with tests/coverage/screenshots	The actual build
Want me to mde start a prototype plan (live pages on the fake API, no backend yet) or go straight to the implementation plan (scaffold + real stack)? Either way it'll build on the 11 specs and the Design Specs already in place.