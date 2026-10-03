---
type: feature
id: annotations
title: Annotations (reviewer feedback on live pages)
origin: mde
impacts:
  - web-ui
default: on
---

# Annotations

## Purpose

Reviewer feedback attached to live page elements, persisted and re-displayed on reload, so
a reviewer (or an AI) can leave contextual notes on the running prototype. The mechanism is
**domain-agnostic** — it targets an element by `id`, then `data-testid`, then a DOM path,
and stores the note — so it ships as a **library copied once**, not regenerated per project.

## Applicability

Applies to a preview or prototype requested for the scope. Use the selected real components and connected sample data; any substitute requires an explicit project decision.

## Impact on web-ui

Built whenever there is a user interface (no one has to ask for a "prototype"), and mounted only behind a development flag in configuration (for example `MDE_DEV_TOOLS`), absent from a production build. None of them is authentication or access control.

- **Annotations**: reviewers attach notes to live page elements, persisted and shown again on reload. The mechanism is domain-agnostic, so it ships as a library copied into the application once (never regenerated per project): its bridge script is copied to the served web public folder and loaded by the shell, and its router is mounted on the real application server, called at a relative `/api/annotations`, never through a substitute data source, and stored in one file. Notes find their element by `id`, then `data-testid`, then DOM path, which is why stable selectors matter. An end-to-end test proves it: the embedded application completes the Workbench handshake (`mde-wb-hello`, then `mde-app-ready`), enters annotate mode, clicks an element, and a note is posted and found again on reload. Without the bridge, the router, or a passing test, annotations are not delivered.

## Checks

- Are annotations present only behind the development flag, with the bridge copied and loaded, the router on the real server, and an end-to-end test passing?

## Detail

The fuller guidance behind what the Targets compile from this Feature, with examples. It compiles into no Target.

### Impact on testing

Stable selectors that annotations rely on are the same ones E2E tests use to drive the
running UI — keep important elements addressable.

**A live-app work must ship an E2E test that proves app annotation actually works** — not just
that selectors exist. The test loads the running app embedded as the Workbench does, completes
the `mde-wb-hello` → `mde-app-ready` handshake, enters annotate mode, clicks an element, and
asserts the app posts an `mde-annotation` message (or that a note round-trips through
`/api/annotations` and re-resolves to the same element on reload). An app where this test is
absent or failing has **not** delivered the annotations facet, regardless of whether the library
files are present.
