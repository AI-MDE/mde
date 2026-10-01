---
type: feature
id: use-case-behavior-diagram
title: Use-case behaviour diagram
origin: mde
impacts:
  - business-requirements
default: n/a
---

# Use-case behaviour diagram

## Purpose

A visual view of **what happens inside one use case** — its steps, the actor's presence, the
choices offered, the branches taken, and the outcomes reached — generated from that use case's
```usecase DSL block.

This is the perspective a business reader signs off (`MDE_Use_Cases.md` §5, Perspective A). The DSL
is AI-generated and AI-maintained; users are not expected to read YAML, so the diagram is how they
actually review behaviour.

Distinct from `usecase-actor-diagram`, which shows **who performs which use cases** across a
capability. This one shows the behaviour **within** a single use case. Both are views; neither is a
source of truth.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.

## Impact on business-requirements

When a use case is created or its behaviour changes, produce a **behaviour diagram** as
**Graphviz DOT** in `docs/diagrams/use-cases/<use-case-slug>.dot`, rendered to
`<use-case-slug>.svg`; the `<use-case-slug>.md` page embeds the SVG. It is **generated from the
DSL** — never hand-drawn, never a place to record behaviour the DSL does not declare. If the
diagram and the DSL disagree, the DSL is right and the diagram is stale.

Graphviz, not a text renderer's auto-layout: a behaviour graph branches and loops back, and
crossing minimization is the whole problem (see *Layout* below). Render with:

```text
Use a diagram renderer available in the selected project tooling.
```

The `.dot` is the generated source; the `.svg` is rendered from it. Lives under `docs/diagrams/`,
never `specs/`.

This is a **mandated output** of the business-requirements target, `perEach: use-case` — one
diagram per use case, listed in that target's `## Outputs` table. Prose here describes how to build
it; the Outputs row is what makes a work actually required to produce it.

### What the diagram must show

- **Steps** — one node per step, labelled with its `sequence` and `narrative`. The step **id** is
  the node id, so every other view can link to the same node.
- **Trigger** — a distinct entry node feeding the first step.
- **Outcomes** — terminal nodes, visually distinct from steps (rounded), collected on **one side**
  so the graph reads as a spine with terminals rather than a tangle.
- **Branches** — one edge per `next` branch, labelled with the branch's **`label`**, never its
  `when` expression. A business reader must never be shown raw JavaScript.
- **Choices** — where a page operation offers a `choice`, show the options as a labelled group on
  the step, each named by its **control** (`invokes`). A choice is a fork the actor resolves, and
  the diagram must show it as one.
- **Actor presence** — mark the steps where a human acts: those carrying a `load-page` or
  `use-page` operation. Presence is an **interval** that can span steps (a `load-page` in one step
  and a `use-page` in a later one is the same visit, not two), so render it as a continuous span
  rather than isolated marks.
- **Child use cases** — a step with `use:` renders **visually distinct** (dashed) from a step with
  operations, and links to that use case's own diagram. Composition is not a mechanic.
- **Waits** — a step with `wait-for:` renders as a distinct **suspension** node (e.g. an hourglass
  glyph or a doubled border), labelled with the `event` and, where present, the resuming `actor`
  and the `timeout`. This is the one place the diagram must show that **time passes**: steps drawn
  in an unbroken chain read as one sitting, which is exactly the false impression the wait exists
  to correct. The expiry branch renders like any other branch, to its own outcome.
- **Journey context** — the `preceded-by` use case(s) as **collapsed** nodes feeding the trigger:
  one node each, linked, never expanded inline. The diagram stays at one level of abstraction.
- **Conditions** — the conditions anchored to each step, as a marker or annotation. A condition
  with no `at-step` is a use-case-level obligation and is listed against the diagram as a whole,
  not attached to any node.

### Layout: lay out to avoid crossing lines

A behaviour graph crosses itself easily — several branches converging on one outcome, a loop back
to an earlier step — and a crossed diagram is unreadable regardless of how faithful it is.

**Use these exact layout settings so crossings are actually minimized** (do not substitute —
`splines=true` curves edges freely and tangles them):

```text
graph [rankdir=TB, splines=ortho, nodesep=0.5, ranksep=0.8, overlap=false];
```

- **`rankdir=TB`** — steps descend as a spine; the flow reads top to bottom.
- **`splines=ortho`** — right-angle edge routing that avoids nodes (the crossing-reducer). Never
  `splines=true`.
- **Do NOT set `concentrate=true`.** Unlike an ERD, two branches between the same pair of nodes are
  *different routes with different labels* — merging them would lose a branch, and branch coverage
  counts each one.
- **Rank the outcomes together** (`{rank=same; …}`) so terminals form one column rather than
  scattering. A reader should see the shape immediately: *these are the steps, these are the ways
  it can end.*
- **Order the outcome column to minimise crossings** — by where each branch leaves the spine, not
  by declaration order in the DSL. Outcome order carries no meaning, so it is free to serve
  legibility.
- **A loop-back forces attention.** A branch returning to an earlier step (a revise-and-retry path)
  is the most common source of crossings; give it `constraint=false` so it does not distort the
  rank assignment of the spine.
- **A densely-branched step forces a split.** When one step carries five or more outgoing branches,
  or the use case exceeds roughly a dozen steps, a single diagram cannot stay legible: emit the
  main spine and render that step's branching as its own sub-diagram
  (`<slug>-<step-id>.dot/.svg`). Splitting is the rule, not a fallback — a tangled diagram is a
  defect.

Graphviz lays out the graph from these settings; do **not** hand-place nodes. The diagram is
regenerated whenever the DSL changes, so it must come out legible each time without manual cleanup.

### What the diagram must NOT show

- **`when` expressions** — the `label` is what a human reads (§10).
- **Page internals** — fields, validation, control states. Those are the page spec's (§5).
- **Routes, endpoints, table names** — the diagram is the requirement view, not the wizard view.
- **Behaviour absent from the DSL.** The diagram adds nothing; it renders.

### Absences are findings, not blanks

A use case with **no page operation anywhere** draws with no actor — which, when the use case
declares actors, means human interaction was modelled as `api`/`service` calls. Render the absence
visibly rather than omitting the actor silently; it is the tell for a mis-modelled use case
(`use-case-catalogue`).

A use case with **no `preceded-by`** is a journey start. Show that it has no entry context rather
than simply drawing nothing — it identifies the capability's entry points.

## Audit

Judge whether the diagram is a **faithful rendering** of the DSL or a decorative drawing.

Read a sample against their use-case files: does every step, branch, and outcome in the DSL appear,
and does the diagram introduce nothing the DSL does not declare? Are branch edges labelled with the
branch's `label` rather than its expression? Where a step offers a `choice`, is the fork visible —
or has it been flattened into a single edge, losing the alternatives a scenario must exercise?

Report each diagram as **generated** (complete and faithful to its DSL) or **stale/decorative**
(missing steps or branches, expressions shown instead of labels, choices flattened, or content the
DSL does not contain).

## Checks

- When a use case is in scope, is there a behaviour diagram (`.dot` + rendered `.svg`, embedded in
  `.md`) under `docs/diagrams/use-cases/` rendering its steps, branches, and outcomes?
  · evidence: `docs/diagrams/use-cases/<slug>.dot` + `.svg` per in-scope use case
  · when: static
- Does the diagram cover **every** step, branch, and outcome the DSL declares (none dropped), and
  introduce none the DSL does not?
  · evidence: diagram nodes/edges vs. the use case's ```usecase block
  · when: static + AI review
- Are branch edges labelled with each branch's **`label`** rather than its `when` expression, so a
  business reader is never shown a raw expression?
  · evidence: edge labels vs. DSL `next[].label`
  · when: static
- Where a page operation offers a **`choice`**, is the fork rendered as alternatives — each named
  by its control — rather than flattened into one edge?
  · evidence: choice options in the diagram vs. DSL `choice[].invokes`
  · when: static + AI review
- Is **actor presence** shown across the steps where a human acts (`load-page` / `use-page`),
  rendered as a continuous interval where it spans steps — and is its **absence** visible when a
  use case declares actors but carries no page operation?
  · evidence: actor marks vs. steps carrying page operations
  · when: static + AI review
- Are steps invoking a **child use case** (`use:`) visually distinct from steps carrying
  operations, and linked to that use case's own diagram rather than expanded inline?
  · evidence: dashed/linked child nodes vs. DSL `use:` steps
  · when: static
- Is every `wait-for` step rendered as a distinct **suspension** node labelled with its business
  event (and the resuming actor / timeout where declared) — so a reader sees where the transaction
  pauses instead of reading the flow as one uninterrupted sitting?
  · evidence: suspension nodes vs. DSL `wait-for:` steps
  · when: static
- Are `preceded-by` use cases shown as **collapsed** entry context (one node each, linked, not
  expanded), or is the absence of any shown for a journey start?
  · evidence: entry-context nodes vs. DSL `preceded-by`
  · when: static
- Is the diagram **laid out to avoid crossing lines** — the mandated `splines=ortho` settings (and
  NOT `concentrate=true`, which would merge distinct branches), outcomes ranked into one column,
  loop-backs given `constraint=false`, and a densely-branched step split rather than shipped as a
  tangle?
  · evidence: `docs/diagrams/use-cases/<slug>.dot` graph settings + rendered `.svg`
  · when: static + AI review
