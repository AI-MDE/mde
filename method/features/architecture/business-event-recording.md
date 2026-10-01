---
type: feature
id: business-event-recording
title: Business event recording
origin: mde
impacts:
  - architecture
  - persistence
  - testing
default: n/a
---

# Business event recording

## Purpose

One **canonical recorder** writes every accepted business event to one append-only **journal**, so a
declared fact is recorded the same way wherever it is produced — and so there is one place evidence,
audit, and the viewer can read it from.

The authoritative model is `mde.specs/design/business-event.md` (§Canonical Event Recording). The
business catalogue (`business-event-catalogue`) declares *which* facts matter; this feature governs
*how* an occurrence is recorded.

## Impact on architecture

**Every producer records through one shared method.** Producers must not invent their own event
tables, envelopes, ids, or recording conventions:

```text
recordBusinessEvent(transaction, event)
```

The recorder validates the event type is declared, validates the data against its contract version,
assigns the occurrence id, adds source/subject/time/correlation/causation, appends to the journal,
**participates in the same transaction as the business change**, and returns the recorded identity
for evidence and correlation.

This is the `shared-access-enforcer` shape applied to events. There is no per-event realization
file and no per-producer recorder.

**The recorder is GENERATED from the catalogue, not hand-written.** Like the access enforcer, it
consumes the declared events and carries their provenance inline, so a reviewer can see which
catalogue entry each branch serves:

```text
// MDE event trace: leave-request-submitted subject=leave-request facts=[employee, leave-type, …]
```

An app whose recorder does not mention a declared event is not recording it, whatever the catalogue
says.

### The journal is immutable; delivery state is separate

```text
Business Event Journal      immutable — WHAT HAPPENED
Event Delivery Records      mutable   — destination, attempts, status, error, acknowledgement
```

Publishing, retrying, acknowledging, or abandoning a delivery must never modify the recorded fact.
One occurrence may have several delivery records for different consumers or channels. Do not
collapse them into a `published` flag on the event row.

The journal is **not** automatically the source of truth for entity state: recording events does not
imply event sourcing.

### Recording is required; delivery is not

Accepting a business event requires **recording**. It does not require a dispatcher, a broker, a
listener, or a notification — those are separate optional realization features
(`domain-event-dispatch`, `workflow-event-trigger`, `integration-event-publication`,
`integration-event-consumption`, `event-notification`, `event-stream-processing`), selected by
design per event, each with its own obligations. **Unselected realization features create no
obligations.**

A listener is therefore never part of the event definition or the recorder — it is the output of a
selected consuming feature.

## Impact on persistence

The journal is one logical append-only store; the physical form (relational table, document
collection, append-only log) is the stack's choice. It records at least: occurrence id; event type;
contract version; source; subject type and business key; occurrence and recording timestamps; actor
where relevant; correlation and causation ids; the immutable event data.

**The transaction rule.** When an event represents the successful result of a state-changing
operation, the entity change and the durable event record must not disagree. Either commit both
atomically, or use an equivalent mechanism that cannot lose a committed fact. Where a database change
must result in asynchronous publication, the **transactional outbox** is the preferred default: the
business change and the outbox record commit in one local transaction, and a separate publisher
delivers afterwards. Publishing after commit, outside the transaction, is the unsafe dual write this
rule exists to prevent — the commit succeeds, the publish fails, and a committed business fact is
lost with nothing to detect it.

## Impact on testing

The journal is the **evidence source**: a declared event is proven to work when an occurrence appears
in it with the expected subject and facts. A test asserting only that an operation returned 200 has
not shown the event was recorded, and a declared event that never appears is unrecorded no matter how
green the suite is — the same rule as `ruleEvidence`.

## Rationale

**Why one shared recorder rather than per-capability emitters.** Bespoke per-capability emit code
produces inconsistent envelopes, and inconsistent envelopes make the journal unreadable as
evidence — ids, subjects, timestamps, correlation and causation stop lining up across producers,
so the journal cannot be queried as one record of what happened. This is the same argument that
puts access decisions behind `shared-access-enforcer`.

**Why delivery state must stay out of the event row.** Collapsing delivery into a `published`
flag on the event makes the historical record editable by an operational concern: a retry or an
acknowledgement rewrites the fact. Once an operational process can mutate the journal, its audit
value is gone.

## Audit

Judge whether recording is **canonical** or reinvented per producer.

- Does every producer of a declared event call the shared recorder, or do some write their own event
  rows / publish directly? A bypass is invisible to the journal and therefore to all evidence.
- Is the journal append-only in practice — does any code path UPDATE or DELETE a recorded
  occurrence? Delivery status living on the event row is the common form of this defect.
- Does the recorder participate in the business transaction, or is it called after commit? The
  latter loses facts silently and only under failure, which is when it matters.

Report recording as **canonical** (one recorder, append-only journal, in-transaction) or
**bypassed** (direct writes, mutable occurrences, or post-commit recording).

## Checks

- Does one **shared recorder** exist, and does every producer of a declared event record through it
  rather than writing event rows or publishing directly?
  · evidence: the recorder source + producer call sites vs. the event catalogue
  · when: static + AI review
- Does the recorder **participate in the business transaction** for events that represent a
  state-changing operation's result, so the entity change and the event record cannot disagree?
  · evidence: the recorder's transaction parameter and its call sites
  · when: static + AI review
- Is the journal **append-only**, with delivery state stored separately — no UPDATE/DELETE of a
  recorded occurrence and no mutable delivery flag on the event row?
  · evidence: journal schema + write paths
  · when: static + AI review
- Does the journal record the required fields — occurrence id (distinct from the event type),
  event type, contract version, subject type and business key, occurrence time, correlation?
  · evidence: journal schema vs. the required field list
  · when: static
- Is **every declared event observed in the journal** at least once when its producing use case
  runs? A declared event that never appears is unrecorded, whatever the catalogue says.
  · evidence: `eventEvidence` — declared events vs. journal occurrences in the run evidence
  · when: requires-environment

Verification predicate (specification for a future collector; not executable):

```text
# eventEvidence (app.eventEvidence): a declared event is PROVEN only when an occurrence appears in
# the recorded evidence. The catalogue is the denominator — read from the declarations, never from
# what the app happened to record, or an event nobody implemented would vanish from both sides of
# the comparison and report as covered. This mirrors `ruleEvidence`: a static declaration that an
# event exists proves nothing about it being recorded. requires-environment — vacuous until the
# journal evidence exists (evidencePresent guards it).
WHEN  $app.eventEvidence.inScope IS "true"
THEN  $app.eventEvidence.complete IS "true"
  ELSE "declared business events show no recorded occurrence — ${$app.eventEvidence.noEvidenceCount} never observed: ${$app.eventEvidence.noEvidence}. A declared event that is never recorded is unimplemented, however green the suite is: run the producing use case and record through the canonical recorder so the occurrence reaches the journal."
```

Verification predicate (specification for a future collector; not executable):

```text
# A producer writing its own event row, or publishing directly, bypasses the journal — and an
# occurrence the journal never saw is invisible to evidence, audit, and the viewer. Catch the
# common forms: an INSERT into an events-ish table, or a broker publish, in capability source
# that is not the shared recorder itself.
EVERY $t IN $scope.trace WHERE $t.type IS "source"  AND  $t.path MATCHES "src/server/(?!shared/).*\.(ts|js|mjs)$"
THEN  $t.content NOT MATCHES "(INSERT\s+INTO\s+[\"'`]?(business_)?event(s|_journal|_log)\b|\.(publish|emit)\s*\(\s*[\"'][a-z][a-z0-9-]*[\"']\s*,)"
  ELSE "a producer writes or publishes an event outside the canonical recorder — that occurrence never reaches the Business Event Journal, so evidence, audit, and the viewer cannot see it; call the shared recorder (recordBusinessEvent) in the business transaction instead"
```
