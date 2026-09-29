# Work Meta-Model

## Purpose

Define how MDE tracks the Goal, Current Work, review activity, notes, and the append-only record of progress.

MDE does not prescribe how the user organizes work. Terms such as phase, work package, task, feature, or step may be useful to the user, but they are not required Method concepts.

## Concepts

### Goal

The result the user is ultimately trying to achieve.

The user owns the Goal and controls the journey. The AI may recommend useful next work but does not impose a rigid path.

### Current Work

The bounded work the user is doing now.

Current Work provides the context and target for actions such as build, verify, review, and release. It records:

- what is currently being worked on;
- the Active Strategy guiding the AI;
- the expected output when useful.

The user may describe or organize Current Work using any labels that are useful. MDE does not require a Phase or Work Package hierarchy.

### Strategy

Guidance for how the AI, a human, or supporting tooling approaches and reasons about Current Work (see [Strong](../defaults/strategies/strong.md) and [Soft](../defaults/strategies/soft.md)).

Strategy is a behavioral realization. The applicable model defines what knowledge and behavior mean; Strategy describes how that behavior should be pursued. Strategy may use, discover, and refine Architecture, but it must respect established architectural constraints unless a change is explicitly resolved.

**Architecture constrains behavior; Strategy guides behavior.**

Strategy guides; it does not impose a workflow.

### Status

Append-only records of meaningful progress and recommended next actions.

Status is maintained as `status.jsonl`: one JSON object per line, appended rather than rewritten.

A Progress record:

```json
{"type": "progress", "at": "2026-09-16T04:20:00Z", "text": "Implemented the assignment allocation-cap rule.", "evidence": "src/rules/allocation-cap.ts; tests/allocation-cap.spec.ts"}
```

A Next record:

```json
{"type": "next", "at": "2026-09-16T04:21:00Z", "text": "Wire the allocation-cap rule into the assignment API handler.", "reason": "Rule exists but nothing calls it yet."}
```

The last `next` record is the current recommendation; previous records remain history.

### Trace

Selective causal traceability for meaningful changes. `trace.jsonl` records why something changed, the intent or decision behind it, where it was realized, and likely impacts when useful. It complements Git history rather than duplicating it.

### Knowledge provenance

Evidence status (`inferred`, `confirmed`, `observed`), supporting evidence, open
questions, and decision provenance are work records. Keep them under `work/`
and identify the affected concept and section from there. Record the relevant
fact or decision, its status, and its source so removing annotations from Specs
does not erase uncertainty or imply approval. An existing work record or a
focused file such as `work/knowledge-provenance.md` may hold this information;
no additional workflow or approval gate is implied.

Concepts do not carry these statuses or references back to this tracking,
including in Notes. Business lifecycle status remains part of the concept.

### Review

A human review of Current Work or an explicitly narrower target.

Reviews are recorded because MDE must display the material being reviewed, collect feedback, track findings and decisions, and preserve the review outcome.

A Review should identify at least:

- target — Current Work by default;
- Git commit/version being reviewed;
- status — for example open or completed;
- findings and feedback;
- resulting decisions when applicable.

Review is collaborative work state. Release history is not duplicated here; release/version history belongs to Git.

### Note

A user note attached to a concept, file, section, selection, or other useful target.

Notes are universal. A Note may optionally reference a Review:

- without a Review reference, it is a general Note;
- with a Review reference, it is a Note made in the context of that Review.

The user should simply be able to **add a note**. MDE determines the current context rather than requiring the user to choose a note type.

A Note may contain:

- target;
- location, when applicable;
- text;
- review reference, optional;
- status, when useful;
- created timestamp.

### Session Log

Chronological working history for a session or interaction period. Logs preserve broader conversational/work evidence without making every utterance durable project knowledge.

## Work state

Active work lives directly under `work/`:

```text
work/
  goal.md
  current.md
  status.jsonl
  trace.jsonl
  notes/
  reviews/
  logs/
```

- `goal.md` — the Goal.
- `current.md` — Current Work, Active Strategy, and expected output when useful.
- `status.jsonl` — append-only progress and next-action records.
- `trace.jsonl` — selective causal trace.
- `notes/` — user Notes, optionally associated with a Review.
- `reviews/` — Review records and feedback.
- `logs/` — session-oriented working history.

Git remains authoritative for commits, branches, tags, and releases. MDE does not maintain a parallel release record in `work/`.

## Core constraints

- The user owns the Goal and controls the journey.
- Current Work is the default target for build, verify, review, and release intents unless the user specifies a narrower target.
- MDE does not require Phase, Work Package, Scope, or similar organizational labels.
- Strategy guides reasoning; it must not silently become rigid process enforcement.
- Status and Trace are append-only.
- Notes may exist with or without Review context.
- Reviews preserve human feedback and decisions; releases remain Git concerns.
