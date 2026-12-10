---
type: audit-view
title: Audit — mdex
---

# Audit — mdex — COMPILED from features' `## Audit`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Audit
     section and recompile. Each ## Audit speaks in GENERAL terms (what quality looks like
     for this concern). SCOPE is applied by the CALLER at run time, not authored here: an
     audit run for a plan adds "perform these checks for this plan's scope only"; an
     app-wide run adds none. The auditor is a FRESH session — it did not build this. -->

You did not build this. Do not trust that an artifact or control *exists* — judge whether
it *behaves*, by driving the real running app (or reading the specs, for BA/design targets)
and corroborating against a witness the author does not control (the app's own request/write
log, a read-back after a mutation, the spec's own content).

## How to report — every finding must be actionable

Do not write a vague narrative. For **each concern** you audit, produce one row:

| field | what it must contain |
|---|---|
| **concern** | the specific artifact/control/operation judged (name it: `client.create`, "Employee Directory save button", "review-period-constraint") — never "the API" or "the UI" in general |
| **verdict** | **genuine** · **fake** · **not-exercised** (you could not drive it — say why). For a Spec: genuine when it meets the concern, fake when it only appears to |
| **witness** | the concrete evidence you observed: a server-log line, a read-back result after a mutation, the missing route/operation, the placeholder text quoted. A verdict with no witness is not a finding |
| **severity** | **high** (core substance is fake — a mutating action that never persists, a rule not enforced) · **medium** · **low** |
| **fix** | the concrete next action to make it genuine (name the file + what to change) — so the finding is directly actionable in a repair plan |

End with a **summary**: counts (**N genuine · M fake · K not-exercised**), and the **fakes ranked
most-severe first** with their fix. A `fake` on an in-scope artifact is a real defect — state it
plainly; do not soften it to "could be improved". "It exists / it responded 200 / the section is
filled" is never a genuine verdict on its own.

### Framework first  `[feature: framework-first]`

- Is anything the framework gives written again by the application (an endpoint, a query, a login, a page a
  profile page shows, a script)? Name each, with the framework part that already does it.
- Where the framework could not do something, is it recorded as a limitation or a Question, not worked around?

### Entity Classes, only for what the design can't say  `[feature: mdex-entity-classes]`

- Is each method of each Entity Class a code rule, a custom operation or a hook of the design? Would any be a design
  rule (a condition the design can say)?
- Does any change records other than through `ctx.tx.run`, open a transaction, or skip authorization?

### The framework's pages  `[feature: mdex-pages]`

- Is any page of the application's own doing what a profile page or a dashboard already does? Name it, with the
  framework's page that serves.
- Does any page call the runtime other than through `api.ts`, or name another page directly instead of an entity
  and a function?

### A prepared environment  `[feature: mdex-prepared]`

- Did the agent install, configure `.env`, or probe the environment itself instead of running `mde prepare`?

### Tests through the API, against the running application  `[feature: mdex-tests]`

- Name each business rule and each operation with no test that accepts and refuses it, or that allows and refuses it
  per role.
- Does any test check only that a call answered, not what it did (the record read back, the refusal's rule)?
