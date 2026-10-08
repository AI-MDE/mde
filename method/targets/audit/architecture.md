---
type: audit-view
title: Audit — architecture
---

# Audit — architecture — COMPILED from features' `## Audit`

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

### Conformance  `[feature: architecture-conformance]`

- Does the code conform to the layers, dependency direction, and boundaries, with every deviation recorded as an exception?

### Content  `[feature: architecture-content]`

- Does the architecture reference the selected stack and keep its concerns separate?
- Is each decision traceable to business needs, and is each technology choice resolved, supported, and consistent with it?

### Diagrams  `[feature: architecture-diagrams]`

- Does the architecture diagram show every layer and component the application has, and only those?
- Does the interaction diagram show every layer of the architecture diagram, communicating as the code does (the same calls, requests, events, and order), including the paths that change the outcome?
- Does each diagram live in the `diagrams/` folder of the section it depicts, and agree with the Specs it shows?
- Does the navigation diagram show every page of the agreed page set and of the application's page inventory, each role's entry, and the links a person actually follows, and nothing else?

### Resolve selections into Specs  `[feature: architecture-resolve-selections-into-specs]`

- Are the selections from `mde init` resolved into decisions, and are the Targets in scope recorded?
- Does the architecture diagram show the components and dependencies the specifications decide, and agree with them?
