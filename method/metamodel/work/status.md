---
type: concept-type
title: Status
description: The current state of the work: what has been done and what comes next.
icon: 📍
---

# Status

Status records where the current work stands, so a person or an AI can pick it up without asking. It lives in `work/current/status.md` as part of [Current Work](current-work.md).

## Content

- **Progress** — what has been done, with the evidence for it.
- **Next** — what the work should do next, and why.

Keep it short and current: replace stale entries rather than appending forever. Durable application knowledge belongs in Specs, not here, and open questions belong in [Questions](questions.md).

An older append-only `work/status.jsonl` (one JSON record per line) is still read by the Workbench for projects that have one.
