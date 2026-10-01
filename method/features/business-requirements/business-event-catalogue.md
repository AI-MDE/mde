---
type: feature
id: business-event-catalogue
title: Business event catalogue
origin: mde
impacts:
  - business-requirements
default: n/a
---

# Business event catalogue

## Purpose

Capture the business-significant facts an application must recognize **independently of the
operation or entity change that produced them** — so a handoff between actors, transactions, or
systems is a declared artifact rather than an implicit consequence of a state transition.

The authoritative model is `mde.specs/design/business-event.md`. This feature states what the
method requires of an event catalogue.

## Applicability

Applies to the relevant Requirements concepts in scope. The current Meta-model defines concept structure; keep unresolved questions and provenance in Work.

## Impact on business-requirements

An event is a **fact that has occurred**, named in past tense, owned by the entity it is about
(or by the capability, when no entity naturally owns it):

```text
specs/requirements/entities/<entity>/events/<event>.md
specs/requirements/capabilities/<capability>/events/<event>.md
```

Each event declares: a stable `id`; a completed-fact `title`; its `subject`; what it `means`; its
`significance` (a category **and** the independent consequence that justifies it); the use-case
**outcome** that produces it; the facts it carries; and its known consumers.

### A state change is not an event

> A state change may **produce** a business event. A state change is **not** an event by itself.

This is the whole discipline. Events are selected deliberately — never derived from entity
transitions, CRUD completions, endpoint calls, or successful saves. An occurrence qualifies only
if something in the business must recognize it independently: it hands work to another actor or
transaction, creates an obligation or authorization, materially affects another entity, must reach
an external party, carries contractual/regulatory/reporting weight, marks a business milestone, or
flags an exception needing separate handling.

Mechanically eventing every transition is the CRUD-inventory defect wearing different clothes: the
catalogue fills with occurrences nobody consumes, and the ones that matter stop standing out.

### The catalogue is the denominator

As with business rules, the denominator is **the catalogue** — every event declared as a spec
artifact — not the events some use case happens to mention. A denominator drawn from references
would let a forgotten event vanish from both sides of a comparison and report as covered.

Two obligations follow, and they run in opposite directions:

- **Every declared event is PRODUCED.** Some use-case outcome must declare it in `produces-events`.
  An event no outcome produces is declared but unreachable — it can never occur, so nothing that
  waits on it will ever proceed.
- **Every event REFERENCE resolves.** A use case's `trigger.event`, and any step's `wait-for.event`,
  must name a declared event (or an event explicitly marked `external: true`, for facts raised
  outside this application).

The second closes the gap that made `wait-for` unsafe: without it a transaction can suspend forever
on an event nothing raises, and every check passes.

### External events

A fact raised outside the application — by another system, a scheduler, or a human channel MDE does
not model — is still declared, marked `external: true`, and carries no producing outcome. Declaring
it is what keeps the reference resolvable and the boundary visible; omitting it would push the
reference back to free text.

## Audit

Judge whether the catalogue holds **business facts** or a mechanical mirror of the state model.

For a sample: does each event's significance state an independent business consequence — something
that happens elsewhere because this fact is recognized — or does it restate the transition
("the assignment became approved")? Would removing the event leave a real business gap, or nothing?
Does any entity have an event per transition, which is the tell that they were derived rather than
selected?

Report each event as **justified** (an independent consequence, a real consumer or obligation) or
**derived** (a restated transition, no consumer, no audit or milestone rationale).

## Checks

- Does every event carry a stable `id` **equal to its filename**, a completed-fact `title` (past
  tense, not a command or a CRUD verb), a `subject` that resolves, a `meaning`, and a
  `significance` with both a category and a rationale? OKF identity is the concept's path minus
  `.md`, so an id that disagrees gives one concept two names and every reference must then guess.
  · evidence: `specs/requirements/**/events/*.md` frontmatter and sections
  · when: static
- Is every declared event **produced by some use-case outcome** (`produces-events`), or explicitly
  marked `external: true`? An event nothing produces can never occur.
  · evidence: `businessEvents` — declared events vs. outcome `produces-events`
  · when: static
- Does every **event reference resolve** — each use case's `trigger.event` and each step's
  `wait-for.event` naming a declared event? An unresolvable reference means a use case waits on
  something nothing raises.
  · evidence: `businessEvents` — DSL event references vs. the catalogue
  · when: static
- Does each event's significance state an **independent business consequence**, rather than
  restating the entity transition that produced it?
  · evidence: the `## Significance` rationale vs. the producing outcome
  · when: AI review
- Does the catalogue avoid a **mechanical event per transition** — is the number of events well
  below the number of state transitions, with each one traceable to a consumer, an obligation, an
  audit requirement, or a business milestone?
  · evidence: event count vs. entity transition count; each event's consumers
  · when: AI review
